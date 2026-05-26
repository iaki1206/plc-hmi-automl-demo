import logging

logger = logging.getLogger(__name__)

class SafetyMonitor:
    """
    Functional Safety (SIS) Corellation Engine.
    Prioritizes fail-safe/Profisafe traffic and triggers immediate hard isolation.
    """
    def __init__(self):
        self.safety_hazard_active = False

    def inspect_telemetry_for_safety(self, telemetry_data: dict) -> bool:
        """
        Inspect packets for Safety Instrumented Systems (SIS) compromise attempts.
        Returns True if a Safety Hazard is detected.
        """
        # Look for explicit flags or blocks associated with safety (e.g. S7-1500F F-Blocks)
        is_safety_related = telemetry_data.get("is_safety_block", False)
        write_attempt = telemetry_data.get("write_operation", False)
        
        if is_safety_related and write_attempt:
            logger.critical("[SIS] SAFETY COMPROMISE HAZARD DETECTED! Unauthorized write to Functional Safety logic.")
            self.safety_hazard_active = True
            # Override all adaptive limits
            return True
            
        return False
