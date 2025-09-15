import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { 
  analyzeUrl, 
  executeTests, 
  getTestSuite, 
  listTestSuites, 
  checkUrlAnalysisServiceHealth,
  updateTestCase,
  deleteTestCase,
  type UrlAnalysisRequest,
  type UrlAnalysisResponse,
  type ManualTestCase,
  type TestExecutionReport,
  type TestSuiteInfo
} from '@/lib/urlAnalysisApi';
import { TestCaseEditor } from '@/components/TestCaseEditor';
import LiveTestViewer from '@/components/LiveTestViewer';
import { 
  Globe, 
  Play, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertCircle,
  FileText,
  Target,
  TrendingUp,
  Eye,
  Edit
} from 'lucide-react';

export default function UrlAnalysis() {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');
  const [analysisDepth, setAnalysisDepth] = useState<'basic' | 'detailed' | 'comprehensive'>('detailed');
  const [executeImmediately, setExecuteImmediately] = useState(false);
  const [selectedSuiteId, setSelectedSuiteId] = useState<string | null>(null);
  const [editingTestCase, setEditingTestCase] = useState<ManualTestCase | null>(null);

  // Check service health
  const { data: serviceHealth, isError: serviceError } = useQuery({
    queryKey: ['url-analysis-health'],
    queryFn: checkUrlAnalysisServiceHealth,
    retry: 1,
    refetchInterval: 30000, // Check every 30 seconds
  });

  // List existing test suites
  const { data: testSuitesData, isLoading: isLoadingSuites } = useQuery({
    queryKey: ['test-suites'],
    queryFn: listTestSuites,
    enabled: !serviceError,
  });

  // Get selected test suite details
  const { data: suiteDetails, isLoading: isLoadingSuiteDetails } = useQuery({
    queryKey: ['test-suite', selectedSuiteId],
    queryFn: () => getTestSuite(selectedSuiteId!),
    enabled: !!selectedSuiteId && !serviceError,
  });

  // URL analysis mutation
  const analyzeUrlMutation = useMutation({
    mutationFn: analyzeUrl,
    onSuccess: (data: UrlAnalysisResponse) => {
      queryClient.invalidateQueries({ queryKey: ['test-suites'] });
      setSelectedSuiteId(data.suite_id);
      toast.success('URL Analysis Complete!', {
        description: `Generated ${data.test_suite.test_cases.length} test cases for ${data.page_title}`,
      });
    },
    onError: (error: Error) => {
      toast.error('URL Analysis Failed', {
        description: error.message || 'Failed to analyze the URL. Please check the URL and try again.',
      });
    },
  });

  // Test execution mutation
  const executeTestsMutation = useMutation({
    mutationFn: ({ suiteId, testCaseIds }: { suiteId: string; testCaseIds?: string[] }) =>
      executeTests(suiteId, testCaseIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['test-suite', selectedSuiteId] });
      toast.success('Tests Executed!', {
        description: 'Test execution completed. Check the results below.',
      });
    },
    onError: (error: Error) => {
      toast.error('Test Execution Failed', {
        description: error.message || 'Failed to execute tests.',
      });
    },
  });

  // Update test case mutation
  const updateTestCaseMutation = useMutation({
    mutationFn: ({ suiteId, testCaseId, testCase }: { 
      suiteId: string; 
      testCaseId: string; 
      testCase: Omit<ManualTestCase, 'id'> 
    }) => updateTestCase(suiteId, testCaseId, testCase),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['test-suite', selectedSuiteId] });
      setEditingTestCase(null);
      toast.success('Test Case Updated!', {
        description: 'Your changes have been saved successfully.',
      });
    },
    onError: (error: Error) => {
      toast.error('Update Failed', {
        description: error.message || 'Failed to update the test case.',
      });
    },
  });

  // Delete test case mutation
  const deleteTestCaseMutation = useMutation({
    mutationFn: ({ suiteId, testCaseId }: { suiteId: string; testCaseId: string }) =>
      deleteTestCase(suiteId, testCaseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['test-suite', selectedSuiteId] });
      setEditingTestCase(null);
      toast.success('Test Case Deleted!', {
        description: 'The test case has been removed from the suite.',
      });
    },
    onError: (error: Error) => {
      toast.error('Delete Failed', {
        description: error.message || 'Failed to delete the test case.',
      });
    },
  });

  const handleAnalyzeUrl = () => {
    if (!url.trim()) {
      toast.error('Please enter a URL');
      return;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      toast.error('Please enter a valid URL starting with http:// or https://');
      return;
    }

    const request: UrlAnalysisRequest = {
      url: url.trim(),
      generate_manual_tests: true,
      analysis_depth: analysisDepth,
      execute_tests: executeImmediately,
    };

    analyzeUrlMutation.mutate(request);
  };

  const handleExecuteTests = (suiteId: string, testCaseIds?: string[]) => {
    executeTestsMutation.mutate({ suiteId, testCaseIds });
  };

  const handleEditTestCase = (testCase: ManualTestCase) => {
    setEditingTestCase(testCase);
  };

  const handleSaveTestCase = (updatedTestCase: Omit<ManualTestCase, 'id'>) => {
    if (!selectedSuiteId || !editingTestCase) return;
    
    updateTestCaseMutation.mutate({
      suiteId: selectedSuiteId,
      testCaseId: editingTestCase.id,
      testCase: updatedTestCase
    });
  };

  const handleDeleteTestCase = () => {
    if (!selectedSuiteId || !editingTestCase) return;
    
    deleteTestCaseMutation.mutate({
      suiteId: selectedSuiteId,
      testCaseId: editingTestCase.id
    });
  };

  if (serviceError) {
    return (
      <div className="container mx-auto py-6">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">URL Analysis Service Unavailable</h2>
          <p className="text-gray-600 mb-4">
            The URL Analysis Service is not running. Please start the service on port 8002.
          </p>
          <div className="bg-gray-100 p-4 rounded-lg text-left max-w-md mx-auto">
            <p className="text-sm font-mono">python url_analysis_service.py</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">URL Analysis & Manual Testing</h1>
          <p className="text-gray-600 mt-2">
            Analyze websites and generate comprehensive manual test cases with AI
          </p>
        </div>
        {serviceHealth && (
          <Badge variant="outline" className="text-green-600">
            <div className="w-2 h-2 bg-green-500 rounded-full mr-2" />
            Service Online
          </Badge>
        )}
      </div>

      <Tabs defaultValue="analyze" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="analyze">Analyze New URL</TabsTrigger>
          <TabsTrigger value="suites">Test Suites</TabsTrigger>
          <TabsTrigger value="live-test">Live Testing</TabsTrigger>
        </TabsList>

        <TabsContent value="analyze" className="space-y-6">
          {/* URL Analysis Form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                URL Analysis
              </CardTitle>
              <CardDescription>
                Enter a URL to analyze and generate manual test cases
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="url">Website URL</Label>
                <Input
                  id="url"
                  type="url"
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={analyzeUrlMutation.isPending}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="depth">Analysis Depth</Label>
                  <Select value={analysisDepth} onValueChange={(value: any) => setAnalysisDepth(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">Basic - Quick analysis</SelectItem>
                      <SelectItem value="detailed">Detailed - Comprehensive testing</SelectItem>
                      <SelectItem value="comprehensive">Comprehensive - Full coverage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2 mt-8">
                  <Checkbox
                    id="execute"
                    checked={executeImmediately}
                    onCheckedChange={(checked) => setExecuteImmediately(!!checked)}
                  />
                  <Label htmlFor="execute">Execute tests immediately</Label>
                </div>
              </div>

              <Button
                onClick={handleAnalyzeUrl}
                disabled={analyzeUrlMutation.isPending || !url.trim()}
                className="w-full"
              >
                {analyzeUrlMutation.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    Analyzing URL...
                  </>
                ) : (
                  <>
                    <Target className="h-4 w-4 mr-2" />
                    Analyze URL & Generate Tests
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Analysis Results */}
          {selectedSuiteId && suiteDetails && (
            <TestSuiteDisplay
              suite={suiteDetails.test_suite}
              executionReport={suiteDetails.execution_report}
              onExecuteTests={(testCaseIds) => handleExecuteTests(selectedSuiteId, testCaseIds)}
              onEditTestCase={handleEditTestCase}
              isExecuting={executeTestsMutation.isPending}
            />
          )}
        </TabsContent>

        <TabsContent value="suites" className="space-y-6">
          {/* Existing Test Suites */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Test Suites History
              </CardTitle>
              <CardDescription>
                Previously analyzed URLs and their test suites
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingSuites ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" />
                </div>
              ) : testSuitesData?.test_suites?.length ? (
                <div className="space-y-4">
                  {testSuitesData.test_suites.map((suite: TestSuiteInfo) => (
                    <Card key={suite.suite_id} className="cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => setSelectedSuiteId(suite.suite_id)}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold">{suite.title}</h3>
                            <p className="text-sm text-gray-600">{suite.url}</p>
                            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                              <span>{suite.test_count} tests</span>
                              <span>Created: {new Date(suite.created_at).toLocaleDateString()}</span>
                              {suite.last_executed && (
                                <span>Last run: {new Date(suite.last_executed).toLocaleDateString()}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {suite.has_execution_report && (
                              <Badge variant="outline" className="text-green-600">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Executed
                              </Badge>
                            )}
                            <Badge variant="secondary">
                              {suite.suite_id.substring(0, 8)}...
                            </Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No test suites found. Analyze a URL to get started.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Selected Suite Details */}
          {selectedSuiteId && suiteDetails && isLoadingSuiteDetails && (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" />
            </div>
          )}

          {selectedSuiteId && suiteDetails && !isLoadingSuiteDetails && (
            <TestSuiteDisplay
              suite={suiteDetails.test_suite}
              executionReport={suiteDetails.execution_report}
              onExecuteTests={(testCaseIds) => handleExecuteTests(selectedSuiteId, testCaseIds)}
              onEditTestCase={handleEditTestCase}
              isExecuting={executeTestsMutation.isPending}
            />
          )}
        </TabsContent>

        <TabsContent value="live-test" className="space-y-6">
          {/* Live Testing Interface */}
          {selectedSuiteId && suiteDetails ? (
            <LiveTestViewer 
              suite={suiteDetails.test_suite}
              selectedTestCases={undefined}
              onExecutionComplete={(report) => {
                // Handle execution completion
                console.log('Live execution completed:', report);
                toast.success('Live test execution completed!');
                
                // Refresh the suite details to get updated results
                queryClient.invalidateQueries({ 
                  queryKey: ['testSuite', selectedSuiteId] 
                });
              }}
            />
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="text-center space-y-4">
                  <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                    <Play className="h-8 w-8 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">No Test Suite Selected</h3>
                    <p className="text-gray-600 max-w-sm">
                      Select a test suite from the "Test Suites" tab to start live browser automation testing.
                    </p>
                  </div>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      // Switch to suites tab
                      const tabsTrigger = document.querySelector('[value="suites"]') as HTMLElement;
                      tabsTrigger?.click();
                    }}
                  >
                    Browse Test Suites
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Test Case Editor Modal */}
      {editingTestCase && (
        <TestCaseEditor
          testCase={editingTestCase}
          isOpen={!!editingTestCase}
          onClose={() => setEditingTestCase(null)}
          onSave={handleSaveTestCase}
          onDelete={handleDeleteTestCase}
          isLoading={updateTestCaseMutation.isPending || deleteTestCaseMutation.isPending}
        />
      )}
    </div>
  );
}

// Component to display test suite details
interface TestSuiteDisplayProps {
  suite: any;
  executionReport?: TestExecutionReport;
  onExecuteTests: (testCaseIds?: string[]) => void;
  onEditTestCase?: (testCase: ManualTestCase) => void;
  isExecuting: boolean;
}

function TestSuiteDisplay({ suite, executionReport, onExecuteTests, onEditTestCase, isExecuting }: TestSuiteDisplayProps) {
  const [selectedTestCases, setSelectedTestCases] = useState<string[]>([]);

  const toggleTestCase = (testCaseId: string) => {
    setSelectedTestCases(prev =>
      prev.includes(testCaseId)
        ? prev.filter(id => id !== testCaseId)
        : [...prev, testCaseId]
    );
  };

  const toggleAll = () => {
    setSelectedTestCases(prev =>
      prev.length === suite.test_cases.length ? [] : suite.test_cases.map((tc: ManualTestCase) => tc.id)
    );
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'passed': return 'text-green-600';
      case 'failed': return 'text-red-600';
      case 'blocked': return 'text-yellow-600';
      case 'not_run': return 'text-gray-500';
      default: return 'text-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'passed': return <CheckCircle className="h-4 w-4" />;
      case 'failed': return <XCircle className="h-4 w-4" />;
      case 'blocked': return <AlertCircle className="h-4 w-4" />;
      case 'not_run': return <Clock className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Suite Overview */}
      <Card>
        <CardHeader>
          <CardTitle>{suite.title}</CardTitle>
          <CardDescription>
            {suite.description} • {suite.test_cases.length} test cases • Est. {suite.estimated_duration_minutes} minutes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Badge variant="outline">{suite.url}</Badge>
              <span className="text-sm text-gray-500">
                Created: {new Date(suite.created_at).toLocaleDateString()}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onExecuteTests(selectedTestCases.length > 0 ? selectedTestCases : undefined)}
                disabled={isExecuting}
              >
                {isExecuting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 mr-2" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    {selectedTestCases.length > 0 ? `Run ${selectedTestCases.length} Selected` : 'Run All Tests'}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Execution Report */}
      {executionReport && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Test Execution Report
            </CardTitle>
            <CardDescription>
              Executed on {new Date(executionReport.executed_at).toLocaleString()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{executionReport.passed}</div>
                <div className="text-sm text-gray-600">Passed</div>
              </div>
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-600">{executionReport.failed}</div>
                <div className="text-sm text-gray-600">Failed</div>
              </div>
              <div className="text-center p-4 bg-yellow-50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-600">{executionReport.blocked}</div>
                <div className="text-sm text-gray-600">Blocked</div>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-600">{executionReport.not_run}</div>
                <div className="text-sm text-gray-600">Not Run</div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">Summary</h4>
                <p className="text-sm text-gray-600">{executionReport.summary}</p>
              </div>

              {executionReport.recommendations.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Recommendations</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {executionReport.recommendations.map((rec, index) => (
                      <li key={index} className="text-sm text-gray-600">{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test Cases */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Test Cases ({suite.test_cases.length})
            </span>
            <div className="flex items-center gap-2">
              <Checkbox
                checked={selectedTestCases.length === suite.test_cases.length}
                onCheckedChange={toggleAll}
              />
              <span className="text-sm">Select All</span>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {suite.test_cases.map((testCase: ManualTestCase) => {
              const executionResult = executionReport?.execution_results.find(
                result => result.test_case_id === testCase.id
              );

              return (
                <Card key={testCase.id} className="border-l-4 border-l-blue-500">
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-4">
                      <Checkbox
                        checked={selectedTestCases.includes(testCase.id)}
                        onCheckedChange={() => toggleTestCase(testCase.id)}
                      />
                      
                      <div className="flex-1 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-semibold">{testCase.title}</h4>
                          <div className="flex items-center gap-2">
                            {onEditTestCase && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onEditTestCase(testCase)}
                                className="h-8 w-8 p-0"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            )}
                            {executionResult && (
                              <div className={`flex items-center gap-1 ${getStatusColor(executionResult.status)}`}>
                                {getStatusIcon(executionResult.status)}
                                <span className="text-sm capitalize">{executionResult.status}</span>
                              </div>
                            )}
                            <Badge variant={getPriorityColor(testCase.priority) as any}>
                              {testCase.priority}
                            </Badge>
                            <Badge variant="outline">{testCase.category}</Badge>
                          </div>
                        </div>

                        <p className="text-sm text-gray-600">{testCase.description}</p>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <h5 className="font-medium mb-1">Preconditions:</h5>
                            <ul className="list-disc list-inside space-y-1 text-gray-600">
                              {testCase.preconditions.map((precondition, index) => (
                                <li key={index}>{precondition}</li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <h5 className="font-medium mb-1">Steps:</h5>
                            <ol className="list-decimal list-inside space-y-1 text-gray-600">
                              {testCase.steps.map((step, index) => (
                                <li key={index}>{step}</li>
                              ))}
                            </ol>
                          </div>

                          <div>
                            <h5 className="font-medium mb-1">Expected Results:</h5>
                            <ul className="list-disc list-inside space-y-1 text-gray-600">
                              {testCase.expected_results.map((result, index) => (
                                <li key={index}>{result}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {executionResult && (
                          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                            <h5 className="font-medium mb-2">Execution Results:</h5>
                            <div className="space-y-2 text-sm">
                              <div>
                                <span className="font-medium">Actual Results:</span>
                                <ul className="list-disc list-inside mt-1 text-gray-600">
                                  {executionResult.actual_results.map((result, index) => (
                                    <li key={index}>{result}</li>
                                  ))}
                                </ul>
                              </div>
                              
                              {executionResult.defects_found.length > 0 && (
                                <div>
                                  <span className="font-medium text-red-600">Defects Found:</span>
                                  <ul className="list-disc list-inside mt-1 text-red-600">
                                    {executionResult.defects_found.map((defect, index) => (
                                      <li key={index}>{defect}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {executionResult.notes && (
                                <div>
                                  <span className="font-medium">Notes:</span>
                                  <p className="text-gray-600">{executionResult.notes}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>Est. {testCase.estimated_duration_minutes} min</span>
                          {testCase.tags.length > 0 && (
                            <div className="flex gap-1">
                              {testCase.tags.map((tag, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
