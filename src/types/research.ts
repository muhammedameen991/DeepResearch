export type ProjectStatus = 'planning' | 'active' | 'review' | 'completed' | 'archived';

export interface ProjectGoal {
  id: string;
  label: string;
  completed: boolean;
}

export interface Subtopic {
  id: string;
  title: string;
  summary: string;
  status: 'pending' | 'in-progress' | 'covered';
}

export interface Project {
  id: string;
  title: string;
  description: string;
  topic: string;
  status: ProjectStatus;
  favorite: boolean;
  tags: string[];
  goals: ProjectGoal[];
  subtopics: Subtopic[];
  createdAt: string;
  updatedAt: string;
}

export type QuestionStatus = 'open' | 'investigating' | 'resolved';
export type QuestionPriority = 'low' | 'medium' | 'high';

export interface ResearchQuestion {
  id: string;
  projectId: string;
  question: string;
  status: QuestionStatus;
  priority: QuestionPriority;
  answerSummary: string;
  linkedSourceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type SourceType = 'article' | 'paper' | 'book' | 'report' | 'dataset' | 'video' | 'web';
export type ReviewStatus = 'unreviewed' | 'verified' | 'disputed' | 'archived';

export interface SourceValidationInfo {
  reachable: boolean;
  httpStatus?: number;
  checkedAt: string;
  error?: string;
}

export interface Source {
  id: string;
  projectId: string;
  title: string;
  url: string;
  description: string;
  author: string;
  publicationDate: string;
  collectionDate: string;
  sourceType: SourceType;
  tags: string[];
  notes: string;
  summary: string;
  citation: string;
  reviewStatus: ReviewStatus;
  favorite: boolean;
  provider?: string;
  validationInfo?: SourceValidationInfo;
  createdAt: string;
  updatedAt: string;
}

export type ClaimType = 'source-backed' | 'interpretation' | 'hypothesis';

export interface Finding {
  id: string;
  projectId: string;
  title: string;
  content: string;
  theme: string;
  claimType: ClaimType;
  linkedSourceIds: string[];
  linkedQuestionIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  projectId: string;
  title: string;
  content: string;
  tags: string[];
  linkedSourceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type GraphNodeCategory = 'concept' | 'entity' | 'method' | 'evidence' | 'question';

export interface GraphNode {
  id: string;
  projectId: string;
  label: string;
  category: GraphNodeCategory;
  description: string;
  x: number;
  y: number;
  linkedSourceIds: string[];
  linkedQuestionIds: string[];
}

export interface GraphEdge {
  id: string;
  projectId: string;
  sourceNodeId: string;
  targetNodeId: string;
  label: string;
}

export interface TimelineEvent {
  id: string;
  projectId: string;
  title: string;
  date: string;
  description: string;
  category: 'milestone' | 'publication' | 'policy' | 'discovery' | 'other';
  linkedSourceIds: string[];
  createdAt: string;
}

export type CitationStyle = 'apa' | 'mla' | 'chicago';

export interface ReportSection {
  id: string;
  key:
    | 'abstract'
    | 'introduction'
    | 'research_questions'
    | 'background'
    | 'findings'
    | 'analysis'
    | 'limitations'
    | 'conclusion';
  title: string;
  content: string;
  provenance: 'source-backed' | 'interpretation' | 'mixed';
}

export interface Report {
  id: string;
  projectId: string;
  title: string;
  citationStyle: CitationStyle;
  sections: ReportSection[];
  selectedSourceIds: string[];
  selectedNoteIds: string[];
  selectedFindingIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  projectId: string;
  action: string;
  entityType:
    | 'project'
    | 'question'
    | 'source'
    | 'finding'
    | 'note'
    | 'graph'
    | 'timeline'
    | 'report';
  entityTitle: string;
  timestamp: string;
}

export type ThemeMode = 'dark' | 'light';
export type FontPreference = 'jakarta' | 'dm-sans' | 'inter' | 'serif';
export type AiStylePreference = 'concise' | 'analytical' | 'critical';

export interface UserPreferences {
  theme: ThemeMode;
  fontFamily: FontPreference;
  compactDensity: boolean;
  defaultCitationStyle: CitationStyle;
  preferredDiscoveryProvider: 'openalex' | 'crossref' | 'wikipedia' | 'serper';
  aiStyle: AiStylePreference;
}

export type WorkspaceTab =
  | 'overview'
  | 'discovery'
  | 'sources'
  | 'notes'
  | 'timeline'
  | 'graph'
  | 'reports'
  | 'activity';

export type AppView =
  | { page: 'landing' }
  | { page: 'dashboard' }
  | { page: 'projects' }
  | { page: 'workspace'; projectId: string; tab: WorkspaceTab; focusEntityId?: string }
  | { page: 'settings' };
