import type {
  AttemptDto,
  ExamSummaryDto,
  OptionDto,
  ResultDto,
} from '../../types/api';

/** Candidate-facing exam catalog mock data. */
export const MOCK_EXAMS: ExamSummaryDto[] = [
  {
    id: 1,
    name: 'Java Fundamentals',
    specialty: 'Java',
    durationMinutes: 30,
    passingScore: 80,
  },
  {
    id: 2,
    name: 'SQL Fundamentals',
    specialty: 'Databases',
    durationMinutes: 30,
    passingScore: 80,
  },
  {
    id: 3,
    name: 'REST & HTTP Architecture',
    specialty: 'Web & APIs',
    durationMinutes: 30,
    passingScore: 80,
  },
];

export interface MockQuestionDefinition {
  questionId: number;
  position: number;
  text: string;
  points: number;
  options: OptionDto[];
}

/**
 * Candidate-facing question & option mock data.
 * Intentionally contains NO answer key / correct-option flags.
 */
export const MOCK_QUESTIONS_BY_EXAM: Record<number, MockQuestionDefinition[]> = {
  1: [
    {
      questionId: 101,
      position: 1,
      text: 'Which keyword prevents a class from being subclassed in Java?',
      points: 1,
      options: [
        { id: 1011, position: 1, text: 'final' },
        { id: 1012, position: 2, text: 'static' },
        { id: 1013, position: 3, text: 'abstract' },
        { id: 1014, position: 4, text: 'private' },
      ],
    },
    {
      questionId: 102,
      position: 2,
      text: 'What is the default value of an int field in a Java class?',
      points: 1,
      options: [
        { id: 1021, position: 1, text: 'null' },
        { id: 1022, position: 2, text: '0' },
        { id: 1023, position: 3, text: '1' },
        { id: 1024, position: 4, text: 'undefined' },
      ],
    },
    {
      questionId: 103,
      position: 3,
      text: 'Which Java collection interface does not allow duplicate elements?',
      points: 2,
      options: [
        { id: 1031, position: 1, text: 'List' },
        { id: 1032, position: 2, text: 'ArrayList' },
        { id: 1033, position: 3, text: 'Set' },
        { id: 1034, position: 4, text: 'LinkedList' },
      ],
    },
    {
      questionId: 104,
      position: 4,
      text: 'Which statement about String in Java is true?',
      points: 2,
      options: [
        { id: 1041, position: 1, text: 'Strings are mutable' },
        { id: 1042, position: 2, text: 'Strings are primitive types' },
        { id: 1043, position: 3, text: 'Strings cannot be compared' },
        { id: 1044, position: 4, text: 'Strings are immutable' },
      ],
    },
    {
      questionId: 105,
      position: 5,
      text: 'Which is the correct signature of the Java application entry point?',
      points: 3,
      options: [
        { id: 1051, position: 1, text: 'public static void main(String[] args)' },
        { id: 1052, position: 2, text: 'public void main(String args)' },
        { id: 1053, position: 3, text: 'static int main(String[] args)' },
        { id: 1054, position: 4, text: 'public static main(String[] args)' },
      ],
    },
  ],
  2: [
    {
      questionId: 201,
      position: 1,
      text: 'Which SQL clause filters rows before grouping?',
      points: 1,
      options: [
        { id: 2011, position: 1, text: 'WHERE' },
        { id: 2012, position: 2, text: 'HAVING' },
        { id: 2013, position: 3, text: 'ORDER BY' },
        { id: 2014, position: 4, text: 'LIMIT' },
      ],
    },
    {
      questionId: 202,
      position: 2,
      text: 'Which keyword removes duplicate rows from a SELECT result?',
      points: 1,
      options: [
        { id: 2021, position: 1, text: 'UNIQUE' },
        { id: 2022, position: 2, text: 'SINGLE' },
        { id: 2023, position: 3, text: 'DISTINCT' },
        { id: 2024, position: 4, text: 'DIFFERENT' },
      ],
    },
    {
      questionId: 203,
      position: 3,
      text: 'Which JOIN returns only rows that match in both tables?',
      points: 2,
      options: [
        { id: 2031, position: 1, text: 'LEFT JOIN' },
        { id: 2032, position: 2, text: 'INNER JOIN' },
        { id: 2033, position: 3, text: 'FULL JOIN' },
        { id: 2034, position: 4, text: 'CROSS JOIN' },
      ],
    },
    {
      questionId: 204,
      position: 4,
      text: 'What does a PRIMARY KEY constraint guarantee?',
      points: 2,
      options: [
        { id: 2041, position: 1, text: 'Faster inserts' },
        { id: 2042, position: 2, text: 'Values can be NULL' },
        { id: 2043, position: 3, text: 'Values can repeat' },
        { id: 2044, position: 4, text: 'Each row is uniquely identified' },
      ],
    },
    {
      questionId: 205,
      position: 5,
      text: 'Which SQL clause filters groups after GROUP BY?',
      points: 3,
      options: [
        { id: 2051, position: 1, text: 'WHERE' },
        { id: 2052, position: 2, text: 'HAVING' },
        { id: 2053, position: 3, text: 'FILTER' },
        { id: 2054, position: 4, text: 'WHEN' },
      ],
    },
  ],
  3: [
    {
      questionId: 301,
      position: 1,
      text: 'Which HTTP status code indicates that a resource was successfully created?',
      points: 2,
      options: [
        { id: 3011, position: 1, text: '200 OK' },
        { id: 3012, position: 2, text: '201 Created' },
        { id: 3013, position: 3, text: '204 No Content' },
        { id: 3014, position: 4, text: '409 Conflict' },
      ],
    },
    {
      questionId: 302,
      position: 2,
      text: 'Which HTTP method is idempotent and typically used to replace a resource or answer?',
      points: 2,
      options: [
        { id: 3021, position: 1, text: 'POST' },
        { id: 3022, position: 2, text: 'PUT' },
        { id: 3023, position: 3, text: 'CONNECT' },
        { id: 3024, position: 4, text: 'TRACE' },
      ],
    },
    {
      questionId: 303,
      position: 3,
      text: 'Which status code is most appropriate when a request conflicts with current resource state?',
      points: 2,
      options: [
        { id: 3031, position: 1, text: '400 Bad Request' },
        { id: 3032, position: 2, text: '404 Not Found' },
        { id: 3033, position: 3, text: '409 Conflict' },
        { id: 3034, position: 4, text: '503 Service Unavailable' },
      ],
    },
    {
      questionId: 304,
      position: 4,
      text: 'Which header tells the server the media type of the request body?',
      points: 2,
      options: [
        { id: 3041, position: 1, text: 'Accept' },
        { id: 3042, position: 2, text: 'Content-Type' },
        { id: 3043, position: 3, text: 'Authorization' },
        { id: 3044, position: 4, text: 'Cache-Control' },
      ],
    },
    {
      questionId: 305,
      position: 5,
      text: 'In a timed certification API, which component must be authoritative for exam expiry?',
      points: 2,
      options: [
        { id: 3051, position: 1, text: 'The browser countdown timer' },
        { id: 3052, position: 2, text: 'Client-side localStorage' },
        { id: 3053, position: 3, text: 'The backend server' },
        { id: 3054, position: 4, text: 'CSS animations' },
      ],
    },
  ],
};

/** Valid mock candidate IDs matching seeded backend candidates plus extra test IDs. */
export const MOCK_VALID_CANDIDATE_IDS = [1, 2, 101, 102, 103];

/** Example submitted attempt & result data for direct inspection / testing. */
export const MOCK_EXAMPLE_ATTEMPT: AttemptDto = {
  id: 9001,
  candidateId: 102,
  examId: 2,
  examVersionId: 2,
  status: 'SUBMITTED',
  startedAt: '2026-11-26T10:00:00.000Z',
  expiresAt: '2026-11-26T10:30:00.000Z',
  remainingSeconds: 0,
  serverTime: '2026-11-26T10:18:42.000Z',
};

export const MOCK_EXAMPLE_RESULT: ResultDto = {
  attemptId: 9001,
  examId: 2,
  status: 'SUBMITTED',
  submissionType: 'MANUAL',
  submittedAt: '2026-11-26T10:18:42.000Z',
  scorePercent: 88.89,
  result: 'PASS',
  earnedPoints: 8,
  totalPoints: 9,
  correctCount: 4,
  wrongCount: 1,
  unansweredCount: 0,
  feedback: 'Congratulations, you passed the exam.',
};
