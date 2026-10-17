export interface Task {
  id: string;
  s: 'open' | 'wip' | 'done' | 'blocked';
  t: string;
  est?: number;
  deps?: string[];
  waiting?: string[];
  src?: string;
  note?: string;
  at?: string;
  by?: string;
}

export interface Phase {
  id: string;
  title: string;
  exit?: string;
  est?: string;
  src?: string;
  tasks: Task[];
}

export interface TrackMarkState {
  name: string;
  updated: string;
  phases: Phase[];
  log: Array<Record<string, unknown>>;
  hooks?: string;
  config: Record<string, unknown>;
}
