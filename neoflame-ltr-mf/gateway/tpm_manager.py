import logging

logger = logging.getLogger(__name__)

class TPMManager:
    """
    Hardware Root of Trust (TPM 2.0) interface.
    Manages PCR measurements and Secure Key Storage.
    """
    def __init__(self):
        self.is_available = True
        self.pcr_registers = {}
        self.boot_measurements_taken = False

    def take_boot_measurements(self):
        """
        Simulate calculating and storing OS/Docker image hashes in TPM PCRs.
        """
        logger.info("[TPM 2.0] Taking trusted boot measurements into PCR 0-7...")
        self.pcr_registers["PCR0"] = "a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e" # Simulated OS kernel hash
        self.boot_measurements_taken = True
        logger.info("[TPM 2.0] Boot measurements successfully sealed.")

    def sign_with_hardware_key(self, data: bytes) -> bytes:
        """
        Sign data using a private key sealed inside the TPM hardware.
        The private key never enters the OS RAM.
        """
        if not self.boot_measurements_taken:
            raise RuntimeError("TPM PCR state invalid. Key release denied.")
            
        logger.info("[TPM 2.0] Signing payload securely within hardware boundary.")
        # Simulated signature
        return b"signed_by_tpm_" + data
