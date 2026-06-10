// Re-export all types
export type { AvatarState, Sentiment } from '@/lib/constants';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface ChatRequest {
  message: string;
  userId: string;
}

export interface ChatResponse {
  reply: string;
  classification?: {
    areaId: string;
    areaName: string;
    subAreaId?: string;
    subAreaName?: string;
    confidence: number;
  };
  sentiment?: {
    label: string;
    score: number;
    avatarState?: string;
  };
  thoughtId?: string;
  followUp?: {
    question: string;
    type: string;
  };
}
