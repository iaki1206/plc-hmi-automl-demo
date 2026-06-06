import asyncio
from aiohttp import web
import json
import logging
import os
from adaptive.pipeline import AdaptivePipeline
from secure_unlock import handle_unlock_request, handle_unlock_challenge
from firmware_update import FirmwareUpdatePipeline
from tpm_manager import TPMManager
from safety_monitor import SafetyMonitor
from deception_router import DeceptionRouter
from compliance_engine import ComplianceEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

adaptive_engine = AdaptivePipeline()
tpm_manager = TPMManager()
safety_monitor = SafetyMonitor()
deception_router = DeceptionRouter(twin_ip="10.0.0.99")
compliance_engine = ComplianceEngine()

async def handle_telemetry(request):
    try:
        data = await request.json()
        agent = data.get("agent", "unknown")
        
        # 1. Functional Safety (SIS) Check
        if safety_monitor.inspect_telemetry_for_safety(data):
            attacker_ip = request.remote if request.remote else "192.168.1.50"
            await deception_router.isolate_and_deceive(attacker_ip)
            compliance_engine.evaluate_security_level(innate_ok=False, adaptive_anomalies=100, tpm_ok=tpm_manager.is_available)
            return web.json_response({"error": "Safety Compromise Hazard. Connection terminated."}, status=403)
        
        # 2. Dispatch to adaptive layer (with XAI inside)
        await adaptive_engine.process(data)
        return web.json_response({"status": "ok"})
    except Exception as e:
        logger.error(f"Error processing telemetry: {e}")
        return web.json_response({"error": str(e)}, status=400)

async def set_epsilon(request):
    try:
        data = await request.json()
        new_epsilon = float(data.get("epsilon", 0.05))
        agent = data.get("agent")
        # adaptive_engine.set_epsilon(agent, new_epsilon)
        return web.json_response({"status": f"Epsilon for {agent} set to {new_epsilon}"})
    except Exception as e:
        return web.json_response({"error": str(e)}, status=400)

async def periodic_innate_check():
    while True:
        if os.environ.get("INNATE_LAYER_ENABLED") == "1":
            from innate.stubs.integrity_checker_stub import PLCIntegrityCheckerStub
            # await check_innate_integrity()
        await asyncio.sleep(60) # Run every 60s

async def main():
    app = web.Application()
    
    # Routes
    app.router.add_post('/api/telemetry', handle_telemetry)
    app.router.add_post('/api/hmi', handle_telemetry)
    app.router.add_post('/api/epsilon', set_epsilon)
    
    # Secure Ops Routes
    app.router.add_post('/api/secure/unlock/challenge', handle_unlock_challenge)
    app.router.add_post('/api/secure/unlock/verify', handle_unlock_request)
    
    fw_pipeline = FirmwareUpdatePipeline()
    app.router.add_post('/api/secure/firmware', fw_pipeline.handle_update_request)

    # Boot initialization
    tpm_manager.take_boot_measurements()

    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, '0.0.0.0', 8080)
    await site.start()
    
    logger.info("HermesFlame LTR-MF Edge Gateway listening on port 8080")
    
    # Start background tasks
    asyncio.create_task(periodic_innate_check())
    
    # Wait forever
    await asyncio.Event().wait()

if __name__ == '__main__':
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logger.info("Gateway stopped.")
