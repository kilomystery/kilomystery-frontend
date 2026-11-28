export type Presentation = {
  edition: number | string;
  grams: number;
  prize: string;
  participants: number;
  tickets: number;
  winners: number;
  status: string;
  results: { rank: number; code: string }[];
};
export function presentation(data: Presentation): string;
export const demoPresentation: Presentation;
