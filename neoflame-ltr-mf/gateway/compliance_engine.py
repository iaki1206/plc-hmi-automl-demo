import logging

logger = logging.getLogger(__name__)

class ComplianceEngine:
    """
    Continuous IEC 62443 Compliance Mapping Engine.
    Correlates technical states into Security Levels (SL).
    """
    def __init__(self):
        self.current_sl = 4  # Start at max security level

    def evaluate_security_level(self, innate_ok: bool, adaptive_anomalies: int, tpm_ok: bool) -> int:
        """
        Map current system state to IEC 62443-4-2 Security Levels (SL-1 to SL-4).
        """
        new_sl = 4
        
        if not tpm_ok:
            new_sl = min(new_sl, 2) # Loss of hardware root of trust degrades SL to 2
            
        if adaptive_anomalies > 5:
            new_sl = min(new_sl, 1) # High anomalies degrade SL to 1 (Foundational)
            
        if not innate_ok:
            new_sl = 0 # Integrity violation means loss of all compliance
            
        if new_sl != self.current_sl:
            logger.warning(f"[IEC 62443] Security Level shifted from SL-{self.current_sl} to SL-{new_sl}!")
            self.current_sl = new_sl
            
        return self.current_sl
