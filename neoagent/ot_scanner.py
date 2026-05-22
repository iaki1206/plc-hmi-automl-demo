import argparse
import socket
import json
import time
import sys

def parse_ports(port_str):
    ports = []
    for p in port_str.split(','):
        if p.strip().isdigit():
            ports.append(int(p.strip()))
    return ports

def scan_host(ip, ports, timeout, delay):
    results = {"ip": ip, "ports": []}
    for port in ports:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.settimeout(timeout / 1000.0)
            result = s.connect_ex((ip, port))
            if result == 0:
                results["ports"].append({"port": port, "state": "open"})
            s.close()
            time.sleep(delay / 1000.0)
        except Exception as e:
            pass
    return results

def main():
    parser = argparse.ArgumentParser(description="OT-Safe Network Scanner")
    parser.add_argument("--target", required=True, help="Target IP or CIDR")
    parser.add_argument("--ports", default="102,502,44818", help="Comma-separated ports")
    parser.add_argument("--timeout", type=int, default=1500, help="Timeout in ms")
    parser.add_argument("--delay", type=int, default=30, help="Delay between ports in ms")
    parser.add_argument("--output", default="json", help="Output format")
    
    args = parser.parse_args()
    ports = parse_ports(args.ports)
    
    # Very basic single-IP support for the demo
    target_ip = args.target.split('/')[0] if '/' in args.target else args.target
    
    host_results = scan_host(target_ip, ports, args.timeout, args.delay)
    
    if host_results["ports"]:
        print(json.dumps([host_results]))
    else:
        print("[]")

if __name__ == "__main__":
    main()
