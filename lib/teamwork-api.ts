import apiClient from './api-client';

export type SubjectType = 'chat' | 'issue' | 'cleaning' | 'payment' | 'claim' | 'general';
/** The chat or record the work is about. No id means a task that stands on its own. */
export interface Subject {
  subjectType: SubjectType;
  subjectId?: string;
}
export type Answer = 'approved' | 'conditional' | 'declined';

export interface WorkItem {
  key: string;
  kind: 'task' | 'approval';
  subjectType: SubjectType;
  subjectId: string;
  title: string;
  story: string | null;
  amount: number | null;
  guestName: string | null;
  propertyName: string | null;
  fromId: string | null;
  from: string | null;
  toId: string | null;
  to: string | null;
  status: 'open' | 'done' | 'withdrawn' | Answer;
  answerNote: string | null;
  answeredBy: string | null;
  finished: boolean;
  since: string;
  lastNote: { author: string | null; body: string } | null;
}

export interface MyWork {
  approvals: WorkItem[];
  tasks: WorkItem[];
  /** Answers to my questions that I have not dealt with yet. */
  answers: WorkItem[];
  waitingOn: WorkItem[];
  finished: WorkItem[];
}

export interface WorkNote {
  id: string;
  author: string;
  body: string;
  at: string;
}

export interface SubjectState {
  assignee: { id: string; name: string } | null;
  amount: number | null;
  questions: WorkItem[];
  notes: WorkNote[];
}

export interface WorkDetail {
  item: WorkItem;
  notes: WorkNote[];
  stay: { arrival: string | null; departure: string | null; platform: string; total: number | null } | null;
  messages: { id: string; guest: boolean; body: string; at: string }[];
  recordLink: string | null;
  chatLink: string | null;
  canAnswer: boolean;
  canFinish: boolean;
}

export interface WorkPerson {
  id: string;
  name: string;
  job: string;
  admin: boolean;
}

const WORK_CHANGED = 'stayiv:work-changed';

/** Tells every open list and bar that work moved, here or on someone else's screen. */
export const announceWorkChange = () => window.dispatchEvent(new Event(WORK_CHANGED));

export function onWorkChange(listener: () => void): () => void {
  window.addEventListener(WORK_CHANGED, listener);
  return () => window.removeEventListener(WORK_CHANGED, listener);
}

async function change<T>(path: string, body: object = {}): Promise<T> {
  const res = await apiClient.post(`/teamwork/${path}`, body);
  announceWorkChange();
  return res.data;
}

const item = (key: string) => `items/${encodeURIComponent(key)}`;

export const teamworkApi = {
  mine: async (): Promise<MyWork> => (await apiClient.get('/teamwork/mine')).data,
  people: async (subjectType: SubjectType): Promise<WorkPerson[]> =>
    (await apiClient.get('/teamwork/people', { params: { subjectType } })).data,
  subject: async (subject: Subject): Promise<SubjectState> =>
    (await apiClient.get('/teamwork/subject', { params: subject })).data,
  detail: async (key: string): Promise<WorkDetail> => (await apiClient.get(`/teamwork/${item(key)}`)).data,
  story: async (subject: Subject): Promise<{ text: string; ai: boolean }> =>
    (await apiClient.post('/teamwork/story', subject)).data,
  assign: (body: Subject & { toId: string | null; title?: string; note?: string }) =>
    change<{ assignee: { id: string; name: string } | null }>('assign', body),
  ask: (body: Subject & { toId: string; question: string; story?: string; amount?: number }) =>
    change<{ key: string; to: string }>('ask', body),
  addNote: (body: Subject & { body: string }) => change<WorkNote[]>('notes', body),
  answer: (key: string, answer: Answer, note?: string) => change(`${item(key)}/answer`, { answer, note }),
  done: (key: string) => change(`${item(key)}/done`),
  reopen: (key: string) => change(`${item(key)}/reopen`),
};
