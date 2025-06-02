import { Cell, Variable } from './index';

export interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  cells: Cell[];
  variables: Variable[];
  estimatedTime: string;
  usageCount: number;
  isOfficial: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TemplateSummary {
  id: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  estimatedTime: string;
  usageCount: number;
  isOfficial: boolean;
  cellCount: number;
}