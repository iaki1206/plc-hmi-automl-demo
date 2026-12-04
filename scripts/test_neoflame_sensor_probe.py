import unittest

from neoflame_sensor_probe import parse_tcpdump_line, split_endpoint


class ProbeParserTests(unittest.TestCase):
    def test_parses_ipv4_tcp_metadata_without_payload(self):
        packet = parse_tcpdump_line(
            "1733400000.125 IP 10.2.0.4.51123 > 10.2.0.8.502: Flags [P.], length 18"
        )
        self.assertEqual(packet["sourceIp"], "10.2.0.4")
        self.assertEqual(packet["destinationIp"], "10.2.0.8")
        self.assertEqual(packet["sourcePort"], 51123)
        self.assertEqual(packet["destinationPort"], 502)
        self.assertEqual(packet["protocol"], "tcp")
        self.assertEqual(packet["packetSize"], 18)
        self.assertNotIn("payload", packet)

    def test_parses_ipv6_endpoints(self):
        self.assertEqual(split_endpoint("[2001:db8::10].4840"), ("2001:db8::10", 4840))

    def test_does_not_treat_last_ipv4_octet_as_a_port(self):
        self.assertEqual(split_endpoint("192.0.2.10"), ("192.0.2.10", None))

    def test_parses_icmp_without_inventing_ports(self):
        packet = parse_tcpdump_line(
            "1733400000.125 IP 192.0.2.10 > 198.51.100.7: ICMP echo request, length 8"
        )
        self.assertEqual(packet["sourceIp"], "192.0.2.10")
        self.assertIsNone(packet["sourcePort"])
        self.assertEqual(packet["protocol"], "icmp")

    def test_ignores_non_ip_output(self):
        self.assertIsNone(parse_tcpdump_line("tcpdump: listening on eno1"))


if __name__ == "__main__":
    unittest.main()
