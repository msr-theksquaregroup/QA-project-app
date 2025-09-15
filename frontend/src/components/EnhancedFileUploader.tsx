import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Upload, Link as LinkIcon, X, FileArchive, AlertCircle, Globe, Target } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface EnhancedFileUploaderProps {
  onFileUpload?: (file: File) => void;
  onFilesUpload?: (files: File[]) => void;
  onUrlUpload?: (url: string) => void;
  onUrlAnalysis?: (url: string, options: { generateTests: boolean; analysisDepth: string }) => void;
  className?: string;
  disabled?: boolean;
  acceptMultiple?: boolean;
  showUrlAnalysis?: boolean; // New prop to show URL analysis option
}

export function EnhancedFileUploader({ 
  onFileUpload, 
  onFilesUpload,
  onUrlUpload,
  onUrlAnalysis,
  className, 
  disabled,
  acceptMultiple = false,
  showUrlAnalysis = true
}: EnhancedFileUploaderProps) {
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [url, setUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // URL Analysis options
  const [generateManualTests, setGenerateManualTests] = useState(true);
  const [analysisDepth, setAnalysisDepth] = useState<'basic' | 'detailed' | 'comprehensive'>('detailed');

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null);
    
    if (rejectedFiles.length > 0) {
      setError(acceptMultiple ? 'Please upload valid code files' : 'Please upload a ZIP file');
      return;
    }
    
    if (acceptMultiple && acceptedFiles.length > 0) {
      onFilesUpload?.(acceptedFiles);
    } else {
      const file = acceptedFiles[0];
      if (file) {
        setUploadedFile(file);
        onFileUpload?.(file);
      }
    }
  }, [onFileUpload, onFilesUpload, acceptMultiple]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptMultiple ? {
      'text/javascript': ['.js'],
      'text/typescript': ['.ts'],
      'text/jsx': ['.jsx'],
      'text/tsx': ['.tsx'],
      'text/plain': ['.cy.js', '.spec.js', '.test.js']
    } : {
      'application/zip': ['.zip'],
      'application/x-zip-compressed': ['.zip'],
    },
    maxFiles: acceptMultiple ? undefined : 1,
    disabled,
    multiple: acceptMultiple,
  });

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }
    
    try {
      new URL(url); // Validate URL
      
      // Check if URL analysis is requested and available
      if (generateManualTests && onUrlAnalysis && showUrlAnalysis) {
        onUrlAnalysis(url.trim(), {
          generateTests: generateManualTests,
          analysisDepth: analysisDepth
        });
      } else {
        onUrlUpload?.(url.trim());
      }
      
      setUrl('');
    } catch {
      setError('Please enter a valid URL');
    }
  };

  const clearFile = () => {
    setUploadedFile(null);
    setError(null);
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Upload Mode Selector */}
      <div className="flex space-x-1 p-1 bg-gray-100 rounded-lg">
        <button
          type="button"
          onClick={() => setUploadMode('file')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors',
            uploadMode === 'file'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          )}
        >
          <Upload className="h-4 w-4" />
          Upload Files
        </button>
        <button
          type="button"
          onClick={() => setUploadMode('url')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors',
            uploadMode === 'url'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          )}
        >
          <LinkIcon className="h-4 w-4" />
          From URL
        </button>
      </div>

      {/* File Upload Mode */}
      {uploadMode === 'file' && (
        <div
          {...getRootProps()}
          className={cn(
            'relative border-2 border-dashed rounded-lg p-6 transition-colors cursor-pointer',
            isDragActive
              ? 'border-blue-500 bg-blue-50'
              : disabled
              ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
              : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50',
            error && 'border-red-500 bg-red-50'
          )}
        >
          <input {...getInputProps()} />
          <div className="text-center">
            {uploadedFile ? (
              <div className="space-y-2">
                <FileArchive className="mx-auto h-8 w-8 text-green-600" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-900">
                    {uploadedFile.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearFile();
                  }}
                  className="mt-2"
                >
                  <X className="h-3 w-3 mr-1" />
                  Remove
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className={cn(
                  'mx-auto h-8 w-8',
                  error ? 'text-red-500' : 'text-gray-400'
                )} />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-900">
                    {isDragActive ? 'Drop the files here' : acceptMultiple ? 'Upload code files' : 'Upload ZIP file'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {acceptMultiple 
                      ? 'Drag & drop JS, TS, JSX, TSX, or test files here, or click to select'
                      : 'Drag & drop a ZIP file here, or click to select'
                    }
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* URL Upload Mode */}
      {uploadMode === 'url' && (
        <div className="space-y-4">
          <form onSubmit={handleUrlSubmit} className="space-y-4">
            <div>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/user/repo or https://example.com"
                className={cn(
                  'w-full px-3 py-2 border rounded-md text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500',
                  error ? 'border-red-500' : 'border-gray-300'
                )}
                disabled={disabled}
              />
            </div>

            {/* URL Analysis Options */}
            {showUrlAnalysis && (
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="h-4 w-4 text-blue-600" />
                  <h4 className="text-sm font-semibold text-blue-900">AI-Powered URL Analysis</h4>
                  <Badge variant="secondary" className="text-xs">New Feature</Badge>
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="generate-tests"
                      checked={generateManualTests}
                      onCheckedChange={(checked) => setGenerateManualTests(!!checked)}
                    />
                    <Label htmlFor="generate-tests" className="text-sm text-blue-800 cursor-pointer">
                      Generate manual test cases automatically
                    </Label>
                  </div>
                  
                  {generateManualTests && (
                    <div className="ml-6 space-y-2">
                      <Label className="text-xs font-medium text-blue-700">Analysis Depth:</Label>
                      <div className="flex gap-2">
                        {[
                          { value: 'basic', label: 'Basic', desc: 'Quick analysis' },
                          { value: 'detailed', label: 'Detailed', desc: 'Comprehensive' },
                          { value: 'comprehensive', label: 'Full', desc: 'Complete coverage' }
                        ].map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setAnalysisDepth(option.value as any)}
                            className={cn(
                              'px-3 py-1 rounded-md text-xs font-medium transition-colors',
                              analysisDepth === option.value
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-blue-600 border border-blue-200 hover:bg-blue-50'
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="text-xs text-blue-600 flex items-center gap-1">
                    <Target className="h-3 w-3" />
                    {generateManualTests 
                      ? 'Will analyze the website and generate manual test cases with AI'
                      : 'Will download source code for traditional analysis'
                    }
                  </div>
                </div>
              </div>
            )}

            <Button 
              type="submit" 
              disabled={disabled || !url.trim()} 
              className="w-full"
            >
              {generateManualTests && showUrlAnalysis ? (
                <>
                  <Target className="h-4 w-4 mr-2" />
                  Analyze URL & Generate Tests
                </>
              ) : (
                <>
                  <LinkIcon className="h-4 w-4 mr-2" />
                  Download from URL
                </>
              )}
            </Button>
          </form>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="flex items-center space-x-2 text-sm text-red-600 bg-red-50 p-3 rounded-md">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

