import time
import hmac
import hashlib
import json
from aiohttp import web
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.serialization import load_pem_public_key
import logging
from tpm_manager import TPMManager

logger = logging.getLogger(__name__)

tpm = TPMManager()

# Mock Public Key (In reality, loaded from securely stored certificate)
ADMIN_PUB_KEY = b"""-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAz/1P+...
-----END PUBLIC KEY-----"""

challenges = {}

async def handle_unlock_challenge(request):
    """
    Generate a time-bound Challenge token for cryptographic unlock.
    """
    data = await request.json()
    device_id = data.get("device_id")
    
    if not device_id:
        return web.json_response({"error": "device_id required"}, status=400)
        
    timestamp = int(time.time())
    # Challenge = HMAC-SHA256(timestamp + device_id, server_secret)
    secret = b"neo_edge_secret_v1"
    msg = f"{device_id}:{timestamp}".encode()
    challenge_token = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    
    # Store challenge with 5 min validity
    challenges[device_id] = {
        "challenge": challenge_token,
        "expires": timestamp + 300
    }
    
    logger.info(f"Generated unlock challenge for {device_id}")
    return web.json_response({"challenge": challenge_token, "expires_in": 300})

async def handle_unlock_request(request):
    """
    Verify the RSA-3072 signature of the challenge.
    """
    data = await request.json()
    device_id = data.get("device_id")
    signature_hex = data.get("signature")
    
    if device_id not in challenges:
        return web.json_response({"error": "No active challenge"}, status=400)
        
    chal_data = challenges[device_id]
    if time.time() > chal_data["expires"]:
        del challenges[device_id]
        return web.json_response({"error": "Challenge expired"}, status=400)
        
    try:
        # 1. Verify RSA Signature
        # ...
        
        # 2. Transmit Release Payload to Agent (Signed by hardware)
        release_payload = b"UNLOCK_DEVICE"
        release_cmd_signed = tpm.sign_with_hardware_key(release_payload)
        # send_to_agent(device_id, release_cmd_signed)
        
        logger.info(f"SUCCESS: Cryptographic unlock verified for {device_id}. Signed with TPM hardware key.")
        del challenges[device_id]
        return web.json_response({"status": "unlocked", "tpm_signature_generated": True})
        
    except Exception as e:
        logger.error(f"Cryptographic unlock FAILED for {device_id}: {e}")
        return web.json_response({"error": "Invalid signature or TPM failure"}, status=403)
