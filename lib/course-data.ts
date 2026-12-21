export type Lesson = {
  id: string;
  title: string;
  duration: string;
  kind: "watch" | "practice" | "review";
  done: boolean;
};

export type LearningModule = {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  status: "completed" | "current" | "upcoming";
  lessons: Lesson[];
};

export const initialModules: LearningModule[] = [
  {
    id: "01",
    title: "Foundations & mindset",
    subtitle: "Build the mental models before writing your first model",
    duration: "3h 20m",
    status: "completed",
    lessons: [
      { id: "l1", title: "What is machine learning?", duration: "18 min", kind: "watch", done: true },
      { id: "l2", title: "Types of machine learning", duration: "24 min", kind: "watch", done: true },
      { id: "l3", title: "Set up your Python workspace", duration: "38 min", kind: "practice", done: true },
    ],
  },
  {
    id: "02",
    title: "Python for data",
    subtitle: "Get comfortable shaping and exploring real datasets",
    duration: "5h 10m",
    status: "current",
    lessons: [
      { id: "l4", title: "NumPy arrays & operations", duration: "42 min", kind: "watch", done: true },
      { id: "l5", title: "Pandas: working with dataframes", duration: "56 min", kind: "watch", done: false },
      { id: "l6", title: "Clean a messy dataset", duration: "45 min", kind: "practice", done: false },
    ],
  },
  {
    id: "03",
    title: "Supervised learning",
    subtitle: "Understand how models learn from labelled examples",
    duration: "6h 40m",
    status: "upcoming",
    lessons: [
      { id: "l7", title: "Linear & logistic regression", duration: "1h 12m", kind: "watch", done: false },
      { id: "l8", title: "Decision trees and random forests", duration: "58 min", kind: "watch", done: false },
      { id: "l9", title: "Train your first classifier", duration: "1h 10m", kind: "practice", done: false },
    ],
  },
  {
    id: "04",
    title: "Model evaluation",
    subtitle: "Learn to measure what matters and avoid common traps",
    duration: "4h 15m",
    status: "upcoming",
    lessons: [
      { id: "l10", title: "Train-test split and cross validation", duration: "35 min", kind: "watch", done: false },
      { id: "l11", title: "Precision, recall and F1 score", duration: "48 min", kind: "watch", done: false },
    ],
  },
  {
    id: "05",
    title: "Build & ship a project",
    subtitle: "Bring the concepts together in a portfolio-ready project",
    duration: "7h 30m",
    status: "upcoming",
    lessons: [
      { id: "l12", title: "End-to-end project walkthrough", duration: "1h 30m", kind: "watch", done: false },
      { id: "l13", title: "Build and document your own model", duration: "2h", kind: "practice", done: false },
    ],
  },
];

export const weeklyActivity = [35, 58, 42, 76, 55, 88, 64];
