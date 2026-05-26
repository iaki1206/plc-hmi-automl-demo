import math
import multiprocessing
import logging
import asyncio
from xai_engine import SHAPStreamingEngine

logger = logging.getLogger(__name__)

class HoeffdingTreeProcess(multiprocessing.Process):
    def __init__(self, agent_id, data_queue, epsilon_queue):
        super().__init__()
        self.agent_id = agent_id
        self.data_queue = data_queue
        self.epsilon_queue = epsilon_queue
        self.n = 0
        self.delta = 0.01
        self.epsilon_override = None

        self.xai_engine = SHAPStreamingEngine()

    def run(self):
        logger.info(f"Started Hoeffding Tree process for agent: {self.agent_id}")
        while True:
            # Check for dynamic epsilon updates
            if not self.epsilon_queue.empty():
                self.epsilon_override = self.epsilon_queue.get()
                logger.info(f"[Adaptive] {self.agent_id} epsilon updated to {self.epsilon_override}")

            # Get telemetry data
            data = self.data_queue.get()
            if data is None:
                break # Poison pill
            
            self.n += 1
            
            # Mathematical Hoeffding Bound: epsilon = sqrt( ln(1/delta) / 2n )
            if self.epsilon_override is not None:
                current_epsilon = self.epsilon_override
            else:
                current_epsilon = math.sqrt(math.log(1 / self.delta) / (2 * self.n))
            
            # Simulate tree split logic
            # if class_diff > current_epsilon:
            #     split_node()
            
            # Calculate streaming SHAP for anomalies (simulated trigger if value > threshold)
            val = data.get("val", 0)
            if val > 30.0 or val < -10.0:
                shap_vals = self.xai_engine.calculate_shap_contributions(data, anomaly_score=85.0)
                logger.warning(f"[Adaptive] Anomaly detected on {self.agent_id}. SHAP Explanation: {shap_vals}")
            
            if self.n % 100 == 0:
                logger.info(f"[Adaptive] {self.agent_id} processed {self.n} packets. Current ε: {current_epsilon:.5f}")


class AdaptiveEngine:
    def __init__(self):
        self.processes = {}
        self.queues = {}
        self.epsilon_queues = {}

    async def process_telemetry(self, agent_id, data):
        if agent_id not in self.processes:
            q = multiprocessing.Queue()
            eq = multiprocessing.Queue()
            p = HoeffdingTreeProcess(agent_id, q, eq)
            p.start()
            self.processes[agent_id] = p
            self.queues[agent_id] = q
            self.epsilon_queues[agent_id] = eq
            
        self.queues[agent_id].put(data)

    def set_epsilon(self, agent_id, epsilon):
        if agent_id in self.epsilon_queues:
            self.epsilon_queues[agent_id].put(epsilon)
            
    def shutdown(self):
        for q in self.queues.values():
            q.put(None)
        for p in self.processes.values():
            p.join()
