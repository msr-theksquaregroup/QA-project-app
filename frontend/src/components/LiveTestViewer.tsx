import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Play, 
  Square, 
  Monitor, 
  Camera, 
  Activity, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertCircle,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { executeTestsLive, createWebSocketConnection, type LiveTestProgress } from '@/lib/urlAnalysisApi';
import type { ManualTestSuite } from '@/lib/urlAnalysisApi';

interface LiveTestViewerProps {
  suite: ManualTestSuite;
  selectedTestCases?: string[];
  onExecutionComplete?: (report: any) => void;
}

interface TestStepProgress {
  testCaseId: string;
  testTitle: string;
  currentStep: number;
  totalSteps: number;
  stepDescription: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  executionTime?: number;
}

export default function LiveTestViewer({ suite, selectedTestCases, onExecutionComplete }: LiveTestViewerProps) {
  const [isExecuting, setIsExecuting] = useState(false);
  const [, setExecutionId] = useState<string | null>(null);
  const [websocket, setWebsocket] = useState<WebSocket | null>(null);
  const [currentScreenshot, setCurrentScreenshot] = useState<string | null>(null);
  const [progress, setProgress] = useState({
    currentTest: 0,
    totalTests: 0,
    percentage: 0
  });
  const [testSteps, setTestSteps] = useState<TestStepProgress[]>([]);
  const [logs, setLogs] = useState<Array<{
    timestamp: string;
    message: string;
    type: 'info' | 'success' | 'error' | 'warning';
  }>>([]);
  const [executionSummary, setExecutionSummary] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  const logsRef = useRef<HTMLDivElement>(null);

  const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
    const newLog = {
      timestamp: new Date().toLocaleTimeString(),
      message,
      type
    };
    setLogs(prev => [...prev, newLog]);
    
    // Auto-scroll to bottom
    setTimeout(() => {
      if (logsRef.current) {
        logsRef.current.scrollTop = logsRef.current.scrollHeight;
      }
    }, 100);
  };

  const startLiveExecution = async () => {
    try {
      setIsExecuting(true);
      setLogs([]);
      setTestSteps([]);
      setCurrentScreenshot(null);
      setExecutionSummary(null);
      
      addLog('🚀 Starting live test execution...', 'info');
      
      // Start live execution
      const response = await executeTestsLive(suite.suite_id, selectedTestCases);
      setExecutionId(response.execution_id);
      
      addLog(`✅ Live execution started (ID: ${response.execution_id})`, 'success');
      addLog(`🔗 WebSocket connecting...`, 'info');
      
      // Create WebSocket connection
      const ws = createWebSocketConnection(response.execution_id);
      setWebsocket(ws);
      
      ws.onopen = () => {
        addLog('🔗 WebSocket connected - Live streaming active!', 'success');
      };
      
      ws.onmessage = (event) => {
        const data: LiveTestProgress = JSON.parse(event.data);
        handleWebSocketMessage(data);
      };
      
      ws.onerror = (error) => {
        addLog('❌ WebSocket error occurred', 'error');
        console.error('WebSocket error:', error);
      };
      
      ws.onclose = () => {
        addLog('🔗 WebSocket connection closed', 'info');
        setIsExecuting(false);
      };
      
    } catch (error) {
      addLog(`❌ Failed to start live execution: ${error}`, 'error');
      setIsExecuting(false);
    }
  };

  const handleWebSocketMessage = (data: LiveTestProgress) => {
    switch (data.type) {
      case 'progress':
        if (data.data) {
          // Update progress
          if (data.data.current_test && data.data.total_tests) {
            const percentage = (data.data.current_test / data.data.total_tests) * 100;
            setProgress({
              currentTest: data.data.current_test,
              totalTests: data.data.total_tests,
              percentage
            });
          }
          
          // Update test steps
          if (data.data.test_case && data.data.step_number) {
            setTestSteps(prev => {
              const existing = prev.find(step => step.testCaseId === data.data!.test_case!.id);
              const newStep: TestStepProgress = {
                testCaseId: data.data!.test_case!.id,
                testTitle: data.data!.test_case!.title,
                currentStep: data.data!.step_number!,
                totalSteps: data.data!.total_steps || 1,
                stepDescription: data.data!.step || data.data!.message,
                status: data.data!.status === 'step_executing' ? 'running' : 'pending'
              };
              
              if (existing) {
                return prev.map(step => 
                  step.testCaseId === data.data!.test_case!.id ? newStep : step
                );
              } else {
                return [...prev, newStep];
              }
            });
          }
          
          // Update test completion
          if (data.data.test_result) {
            setTestSteps(prev => 
              prev.map(step => 
                step.testCaseId === data.data!.test_result!.test_case_id 
                  ? { 
                      ...step, 
                      status: data.data!.test_result!.status === 'passed' ? 'completed' : 'failed',
                      executionTime: data.data!.test_result!.execution_time
                    }
                  : step
              )
            );
          }
          
          // Add status messages to logs
          if (data.data.message) {
            const logType = data.data.status === 'error' ? 'error' : 
                          data.data.status === 'completed' ? 'success' : 'info';
            addLog(data.data.message, logType);
          }
          
          // Handle execution summary
          if (data.data.summary) {
            setExecutionSummary(data.data.summary);
          }
        }
        break;
        
      case 'screenshot':
        if (data.screenshot) {
          setCurrentScreenshot(data.screenshot);
          if (data.step_info?.description) {
            addLog(`📸 ${data.step_info.description}`, 'info');
          }
        }
        break;
        
      case 'execution_complete':
        addLog('🎉 Live test execution completed!', 'success');
        if (data.report && onExecutionComplete) {
          onExecutionComplete(data.report);
        }
        setIsExecuting(false);
        break;
        
      case 'error':
        addLog(`❌ Execution error: ${data.message}`, 'error');
        setIsExecuting(false);
        break;
        
      case 'ping':
        // Keep connection alive
        break;
    }
  };

  const stopExecution = () => {
    if (websocket) {
      websocket.close();
      setWebsocket(null);
    }
    setIsExecuting(false);
    addLog('🛑 Execution stopped by user', 'warning');
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  useEffect(() => {
    return () => {
      if (websocket) {
        websocket.close();
      }
    };
  }, [websocket]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'running': return <Activity className="h-4 w-4 text-blue-500 animate-pulse" />;
      default: return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getLogIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'warning': return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default: return <Activity className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <div className={`space-y-6 ${isFullscreen ? 'fixed inset-0 z-50 bg-white p-6 overflow-auto' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Monitor className="h-6 w-6 text-blue-500" />
            Live Test Execution
          </h2>
          <p className="text-gray-600">
            Real-time browser automation for {suite.test_cases.length} test cases
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </Button>
          
          {!isExecuting ? (
            <Button onClick={startLiveExecution} className="bg-green-600 hover:bg-green-700">
              <Play className="h-4 w-4 mr-2" />
              Start Live Testing
            </Button>
          ) : (
            <Button onClick={stopExecution} variant="destructive">
              <Square className="h-4 w-4 mr-2" />
              Stop Execution
            </Button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {isExecuting && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Test Progress</span>
                <span>{progress.currentTest} / {progress.totalTests}</span>
              </div>
              <Progress value={progress.percentage} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Browser View */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Live Browser View
            </CardTitle>
            <CardDescription>
              Real-time screenshots from browser automation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center relative overflow-hidden">
              {currentScreenshot ? (
                <img 
                  src={`data:image/png;base64,${currentScreenshot}`} 
                  alt="Live browser screenshot"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <div className="text-center text-gray-500">
                  <Monitor className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Waiting for browser automation...</p>
                  {!isExecuting && (
                    <p className="text-sm mt-1">Click "Start Live Testing" to begin</p>
                  )}
                </div>
              )}
              
              {isExecuting && (
                <div className="absolute top-2 right-2">
                  <Badge variant="destructive" className="animate-pulse">
                    🔴 LIVE
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Test Progress & Logs */}
        <div className="space-y-6">
          {/* Test Steps Progress */}
          {testSteps.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Test Steps Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-48">
                  <div className="space-y-3">
                    {testSteps.map((step) => (
                      <div key={step.testCaseId} className="border rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-medium text-sm">{step.testTitle}</h4>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(step.status)}
                            {step.executionTime && (
                              <Badge variant="outline" className="text-xs">
                                {step.executionTime}s
                              </Badge>
                            )}
                          </div>
                        </div>
                        
                        <div className="text-xs text-gray-600 mb-2">
                          Step {step.currentStep} / {step.totalSteps}
                        </div>
                        
                        <p className="text-sm text-gray-700">{step.stepDescription}</p>
                        
                        <Progress 
                          value={(step.currentStep / step.totalSteps) * 100} 
                          className="h-1 mt-2"
                        />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Execution Logs */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Live Execution Logs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64" ref={logsRef}>
                <div className="space-y-2">
                  {logs.map((log, index) => (
                    <div key={index} className="flex items-start gap-2 text-sm">
                      <span className="text-gray-500 text-xs font-mono min-w-[60px]">
                        {log.timestamp}
                      </span>
                      {getLogIcon(log.type)}
                      <span className={
                        log.type === 'error' ? 'text-red-600' :
                        log.type === 'success' ? 'text-green-600' :
                        log.type === 'warning' ? 'text-yellow-600' :
                        'text-gray-700'
                      }>
                        {log.message}
                      </span>
                    </div>
                  ))}
                  
                  {logs.length === 0 && (
                    <div className="text-center text-gray-500 py-8">
                      <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No execution logs yet</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Execution Summary */}
      {executionSummary && (
        <Card>
          <CardHeader>
            <CardTitle>Execution Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{executionSummary.total}</div>
                <div className="text-sm text-gray-500">Total</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{executionSummary.passed}</div>
                <div className="text-sm text-gray-500">Passed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{executionSummary.failed}</div>
                <div className="text-sm text-gray-500">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">{executionSummary.blocked}</div>
                <div className="text-sm text-gray-500">Blocked</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-600">{executionSummary.not_run}</div>
                <div className="text-sm text-gray-500">Not Run</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
