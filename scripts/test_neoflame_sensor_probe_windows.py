import unittest

from neoflame_sensor_probe_windows import parse_tshark_row


class WindowsProbeParserTests(unittest.TestCase):
    def test_parses_only_ipv4_modbus_metadata(self):
        row = "1733400000.125\t10.2.0.4\t\t51123\t\t10.2.0.8\t\t502\t\teth:ethertype:ip:tcp:modbus\t72"
        packet = parse_tshark_row(row)
        self.assertEqual(packet["sourceIp"], "10.2.0.4")
        self.assertEqual(packet["destinationIp"], "10.2.0.8")
        self.assertEqual(packet["sourcePort"], 51123)
        self.assertEqual(packet["destinationPort"], 502)
        self.assertEqual(packet["protocol"], "modbus")
        self.assertEqual(packet["packetSize"], 72)
        self.assertNotIn("payload", packet)

    def test_parses_ipv6_udp_metadata(self):
        row = "1733400000.125\t\t2001:db8::1\t\t4840\t\t2001:db8::2\t\t4840\teth:ethertype:ipv6:udp\t80"
        packet = parse_tshark_row(row)
        self.assertEqual(packet["sourceIp"], "2001:db8::1")
        self.assertEqual(packet["protocol"], "udp")
        self.assertEqual(packet["packetSize"], 80)

    def test_ignores_incomplete_rows(self):
        self.assertIsNone(parse_tshark_row("frame.time_epoch\tip.src"))


if __name__ == "__main__":
    unittest.main()
