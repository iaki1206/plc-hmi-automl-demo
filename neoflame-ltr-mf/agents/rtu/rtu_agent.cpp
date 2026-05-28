// NeoFlame LTR-MF - RTU Telemetry Agent (C++ Embedded)
// Features a circular buffer (FIFO) for disconnected state and exception reporting.

#include <iostream>
#include <string>
#include <vector>
#include <mutex>
#include <thread>
#include <chrono>
#include <cstdlib>
#include <cmath>

#ifdef _WIN32
    #include <winsock2.h>
    #include <ws2tcpip.h>
    #pragma comment(lib, "Ws2_32.lib")
    typedef SOCKET socket_t;
    #define IS_VALIDSOCKET(s) ((s) != INVALID_SOCKET)
    #define CLOSE_SOCKET(s) closesocket(s)
#else
    #include <sys/socket.h>
    #include <arpa/inet.h>
    #include <unistd.h>
    typedef int socket_t;
    #define IS_VALIDSOCKET(s) ((s) >= 0)
    #define CLOSE_SOCKET(s) ::close(s)
#endif

#define BUFFER_SIZE 1024
#define GATEWAY_IP "192.168.1.100"
#define GATEWAY_PORT 8080

class RTUAgent {
private:
    std::vector<std::string> circularBuffer;
    int head = 0;
    int tail = 0;
    bool isConnected = false;
    std::mutex bufMutex;
    float threshold = 50.0;
    float lastVal = 0.0;

    void push(const std::string& data) {
        std::lock_guard<std::mutex> lock(bufMutex);
        if (circularBuffer.size() < BUFFER_SIZE) {
            circularBuffer.push_back(data);
        } else {
            circularBuffer[head] = data; // Overwrite oldest
            head = (head + 1) % BUFFER_SIZE;
            if (head == tail) {
                tail = (tail + 1) % BUFFER_SIZE; // Push tail forward
            }
        }
    }

    std::string pop() {
        std::lock_guard<std::mutex> lock(bufMutex);
        if (circularBuffer.empty() || head == tail) return "";
        std::string val = circularBuffer[tail];
        tail = (tail + 1) % BUFFER_SIZE;
        return val;
    }

public:
    RTUAgent() {
        circularBuffer.reserve(BUFFER_SIZE);
    }

    void simulateProcess() {
        while (true) {
            // Read sensors (Exception Reporting)
            float currentVal = lastVal + ((rand() % 10) - 5);
            if (std::abs(currentVal - lastVal) > 2.0 || currentVal > threshold) {
                std::string payload = "{\"agent\":\"RTU\",\"val\":" + std::to_string(currentVal) + "}";
                push(payload);
                lastVal = currentVal;
            }
            std::this_thread::sleep_for(std::chrono::milliseconds(200));
        }
    }

    void txThread() {
        while (true) {
            socket_t sock = socket(AF_INET, SOCK_STREAM, 0);
            if (!IS_VALIDSOCKET(sock)) {
                std::this_thread::sleep_for(std::chrono::seconds(2));
                continue;
            }

            struct sockaddr_in serv_addr;
            serv_addr.sin_family = AF_INET;
            serv_addr.sin_port = htons(GATEWAY_PORT);
            inet_pton(AF_INET, GATEWAY_IP, &serv_addr.sin_addr);

            if (connect(sock, (struct sockaddr*)&serv_addr, sizeof(serv_addr)) >= 0) {
                isConnected = true;
                while (true) {
                    std::string data = pop();
                    if (data.empty()) {
                        std::this_thread::sleep_for(std::chrono::milliseconds(500));
                        continue;
                    }
                    if (send(sock, data.c_str(), static_cast<int>(data.length()), 0) < 0) {
                        isConnected = false;
                        push(data); // Re-queue
                        break; // Connection lost
                    }
                }
            } else {
                isConnected = false;
                std::this_thread::sleep_for(std::chrono::seconds(2)); // Retry delay
            }
            CLOSE_SOCKET(sock);
        }
    }
};

int main() {
#ifdef _WIN32
    WSADATA wsaData;
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        std::cerr << "WSAStartup failed\n";
        return 1;
    }
#endif

    RTUAgent agent;
    std::thread proc(&RTUAgent::simulateProcess, &agent);
    std::thread tx(&RTUAgent::txThread, &agent);
    
    proc.join();
    tx.join();

#ifdef _WIN32
    WSACleanup();
#endif
    return 0;
}
