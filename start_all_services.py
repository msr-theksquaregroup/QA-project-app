#!/usr/bin/env python3
"""
Startup script for all QA Platform services
Starts the main backend, agent service, and URL analysis service
"""

import os
import sys
import subprocess
import time
import threading
import signal
from pathlib import Path

# Service configurations
SERVICES = [
    {
        'name': 'Main Backend',
        'command': ['python', '-m', 'uvicorn', 'backend.app.main:app', '--reload', '--port', '8000'],
        'port': 8000,
        'cwd': Path.cwd(),
        'color': '\033[94m'  # Blue
    },
    {
        'name': 'Agent Service',
        'command': ['python', 'agent_service.py'],
        'port': 8001,
        'cwd': Path.cwd(),
        'color': '\033[92m'  # Green
    },
    {
        'name': 'URL Analysis Service',
        'command': ['python', 'url_analysis_service.py'],
        'port': 8002,
        'cwd': Path.cwd(),
        'color': '\033[93m'  # Yellow
    }
]

# ANSI color codes
RESET = '\033[0m'
BOLD = '\033[1m'
RED = '\033[91m'
GREEN = '\033[92m'
YELLOW = '\033[93m'
BLUE = '\033[94m'
PURPLE = '\033[95m'
CYAN = '\033[96m'

class ServiceManager:
    def __init__(self):
        self.processes = []
        self.running = True
        
    def print_header(self):
        print(f"{BOLD}{CYAN}{'='*80}{RESET}")
        print(f"{BOLD}{CYAN}🚀 QA Platform - All Services Launcher{RESET}")
        print(f"{BOLD}{CYAN}{'='*80}{RESET}")
        print(f"{GREEN}Starting all services for the QA Analysis Platform:{RESET}")
        print()
        for service in SERVICES:
            print(f"  {service['color']}• {service['name']:<20} → http://localhost:{service['port']}{RESET}")
        print()
        print(f"{YELLOW}Press Ctrl+C to stop all services{RESET}")
        print(f"{CYAN}{'='*80}{RESET}")
        print()
    
    def start_service(self, service):
        """Start a single service in a separate thread"""
        def run_service():
            try:
                print(f"{service['color']}[{service['name']}] Starting...{RESET}")
                
                process = subprocess.Popen(
                    service['command'],
                    cwd=service['cwd'],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    universal_newlines=True,
                    bufsize=1
                )
                
                self.processes.append(process)
                
                # Stream output with service-specific coloring
                for line in iter(process.stdout.readline, ''):
                    if self.running:
                        # Add service prefix to output
                        print(f"{service['color']}[{service['name']}]{RESET} {line.rstrip()}")
                
                process.wait()
                
            except Exception as e:
                print(f"{RED}[{service['name']}] Error: {e}{RESET}")
        
        thread = threading.Thread(target=run_service, daemon=True)
        thread.start()
        return thread
    
    def check_ports(self):
        """Check if any ports are already in use"""
        import socket
        
        occupied_ports = []
        for service in SERVICES:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            try:
                result = sock.connect_ex(('localhost', service['port']))
                if result == 0:
                    occupied_ports.append((service['name'], service['port']))
            except:
                pass
            finally:
                sock.close()
        
        if occupied_ports:
            print(f"{YELLOW}⚠️  Warning: Some ports are already in use:{RESET}")
            for name, port in occupied_ports:
                print(f"   • Port {port} ({name})")
            print(f"{YELLOW}   Services may fail to start or use different ports{RESET}")
            print()
    
    def install_dependencies(self):
        """Install required dependencies for all services"""
        print(f"{BLUE}📦 Checking and installing dependencies...{RESET}")
        
        # Main backend dependencies
        try:
            subprocess.run([
                sys.executable, '-m', 'pip', 'install', 
                'fastapi', 'uvicorn', 'pydantic', 'python-multipart', 'requests'
            ], check=True, capture_output=True)
        except subprocess.CalledProcessError:
            print(f"{YELLOW}   Warning: Could not install main backend dependencies{RESET}")
        
        # URL Analysis service dependencies
        try:
            subprocess.run([
                sys.executable, '-m', 'pip', 'install',
                'beautifulsoup4', 'selenium', 'webdriver-manager', 'langchain', 'langchain-groq'
            ], check=True, capture_output=True)
        except subprocess.CalledProcessError:
            print(f"{YELLOW}   Warning: Could not install URL analysis dependencies{RESET}")
        
        print(f"{GREEN}✅ Dependencies check completed{RESET}")
        print()
    
    def start_all(self):
        """Start all services"""
        self.print_header()
        
        # Install dependencies
        self.install_dependencies()
        
        # Check for port conflicts
        self.check_ports()
        
        # Start all services
        threads = []
        for service in SERVICES:
            thread = self.start_service(service)
            threads.append(thread)
            time.sleep(2)  # Stagger startup
        
        print(f"{GREEN}🎉 All services started!{RESET}")
        print()
        print(f"{BOLD}Service URLs:{RESET}")
        print(f"  • Main Backend API:     {BLUE}http://localhost:8000{RESET}")
        print(f"  • Agent Service:        {GREEN}http://localhost:8001{RESET}")  
        print(f"  • URL Analysis Service: {YELLOW}http://localhost:8002{RESET}")
        print(f"  • Frontend (if running): {PURPLE}http://localhost:5173{RESET}")
        print()
        print(f"{CYAN}API Documentation:{RESET}")
        print(f"  • Main Backend: {BLUE}http://localhost:8000/docs{RESET}")
        print(f"  • URL Analysis: {YELLOW}http://localhost:8002/docs{RESET}")
        print()
        
        try:
            # Keep main thread alive
            while self.running:
                time.sleep(1)
        except KeyboardInterrupt:
            self.shutdown()
    
    def shutdown(self):
        """Shutdown all services gracefully"""
        print(f"\n{YELLOW}🛑 Shutting down all services...{RESET}")
        self.running = False
        
        for process in self.processes:
            try:
                process.terminate()
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
            except:
                pass
        
        print(f"{GREEN}✅ All services stopped{RESET}")
        sys.exit(0)

def main():
    # Handle Ctrl+C gracefully
    service_manager = ServiceManager()
    
    def signal_handler(signum, frame):
        service_manager.shutdown()
    
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    # Check if we're in the right directory
    if not Path('backend').exists():
        print(f"{RED}❌ Error: Please run this script from the QA-project-app root directory{RESET}")
        print(f"   Current directory: {Path.cwd()}")
        sys.exit(1)
    
    # Start all services
    service_manager.start_all()

if __name__ == "__main__":
    main()

