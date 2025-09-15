import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Save, Trash2, Edit3 } from 'lucide-react';
import type { ManualTestCase } from '@/lib/urlAnalysisApi';

interface TestCaseEditorProps {
  testCase: ManualTestCase;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedTestCase: Omit<ManualTestCase, 'id'>) => void;
  onDelete?: () => void;
  isLoading?: boolean;
}

export function TestCaseEditor({
  testCase,
  isOpen,
  onClose,
  onSave,
  onDelete,
  isLoading = false
}: TestCaseEditorProps) {
  const [formData, setFormData] = useState({
    title: testCase.title,
    description: testCase.description,
    preconditions: [...testCase.preconditions],
    steps: [...testCase.steps],
    expected_results: [...testCase.expected_results],
    priority: testCase.priority,
    category: testCase.category,
    tags: [...testCase.tags],
    estimated_duration_minutes: testCase.estimated_duration_minutes
  });

  const [newTag, setNewTag] = useState('');

  if (!isOpen) return null;

  const handleArrayFieldChange = (
    field: 'preconditions' | 'steps' | 'expected_results',
    index: number,
    value: string
  ) => {
    const newArray = [...formData[field]];
    newArray[index] = value;
    setFormData(prev => ({ ...prev, [field]: newArray }));
  };

  const handleArrayFieldAdd = (field: 'preconditions' | 'steps' | 'expected_results') => {
    setFormData(prev => ({
      ...prev,
      [field]: [...prev[field], '']
    }));
  };

  const handleArrayFieldRemove = (
    field: 'preconditions' | 'steps' | 'expected_results',
    index: number
  ) => {
    const newArray = formData[field].filter((_, i) => i !== index);
    setFormData(prev => ({ ...prev, [field]: newArray }));
  };

  const handleAddTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, newTag.trim()]
      }));
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleSave = () => {
    // Filter out empty strings from arrays
    const cleanedData = {
      ...formData,
      preconditions: formData.preconditions.filter(item => item.trim() !== ''),
      steps: formData.steps.filter(item => item.trim() !== ''),
      expected_results: formData.expected_results.filter(item => item.trim() !== ''),
    };

    onSave(cleanedData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Edit3 className="h-5 w-5" />
              Edit Test Case
            </CardTitle>
            <CardDescription>
              Modify the test case details, steps, and expected results
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">Test Case Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter test case title"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                value={formData.category}
                onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                placeholder="e.g., Navigation, Forms, UI Interaction"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe what this test case validates"
            />
          </div>

          {/* Priority and Duration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Select value={formData.priority} onValueChange={(value: "high" | "medium" | "low") => setFormData(prev => ({ ...prev, priority: value }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="duration">Estimated Duration (minutes)</Label>
              <Input
                id="duration"
                type="number"
                min="1"
                max="60"
                value={formData.estimated_duration_minutes}
                onChange={(e) => setFormData(prev => ({ 
                  ...prev, 
                  estimated_duration_minutes: parseInt(e.target.value) || 5 
                }))}
              />
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {formData.tags.map((tag, index) => (
                <Badge key={index} variant="secondary" className="flex items-center gap-1">
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="ml-1 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Add a tag"
                onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddTag}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Preconditions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Preconditions</Label>
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => handleArrayFieldAdd('preconditions')}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Precondition
              </Button>
            </div>
            <div className="space-y-2">
              {formData.preconditions.map((precondition, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    value={precondition}
                    onChange={(e) => handleArrayFieldChange('preconditions', index, e.target.value)}
                    placeholder={`Precondition ${index + 1}`}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleArrayFieldRemove('preconditions', index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Steps */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Test Steps</Label>
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => handleArrayFieldAdd('steps')}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Step
              </Button>
            </div>
            <div className="space-y-2">
              {formData.steps.map((step, index) => (
                <div key={index} className="flex gap-2">
                  <div className="flex items-center justify-center w-8 h-10 bg-gray-100 rounded text-sm font-medium">
                    {index + 1}
                  </div>
                  <Input
                    value={step}
                    onChange={(e) => handleArrayFieldChange('steps', index, e.target.value)}
                    placeholder={`Step ${index + 1}`}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleArrayFieldRemove('steps', index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Expected Results */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Expected Results</Label>
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={() => handleArrayFieldAdd('expected_results')}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Result
              </Button>
            </div>
            <div className="space-y-2">
              {formData.expected_results.map((result, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    value={result}
                    onChange={(e) => handleArrayFieldChange('expected_results', index, e.target.value)}
                    placeholder={`Expected result ${index + 1}`}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleArrayFieldRemove('expected_results', index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-4 border-t">
            <div>
              {onDelete && (
                <Button
                  variant="destructive"
                  onClick={onDelete}
                  disabled={isLoading}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Test Case
                </Button>
              )}
            </div>
            
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose} disabled={isLoading}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isLoading}>
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Save Changes
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
