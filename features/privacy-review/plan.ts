import { reviews, type Review } from "./guidance";

export const taskStatuses = [
  { id: "pending", label: "To review" },
  { id: "complete", label: "Marked complete by you" },
  { id: "unknown", label: "Unavailable or unknown" },
] as const;

export type TaskStatus = (typeof taskStatuses)[number]["id"];
type ReviewId = Review["id"];

export type PrivacyPlan = Partial<Record<ReviewId, Readonly<Record<string, TaskStatus>>>>;

export function findReview(id: string): Review | undefined {
  return reviews.find((review) => review.id === id);
}

export function addReview(plan: PrivacyPlan, reviewId: string): PrivacyPlan {
  const review = findReview(reviewId);
  if (!review || plan[review.id]) return plan;
  return { ...plan, [review.id]: {} };
}

export function markReviewTask(plan: PrivacyPlan, reviewId: string, taskId: string, choice: string): PrivacyPlan {
  const review = findReview(reviewId);
  const status = taskStatuses.find((item) => item.id === choice);
  const previous = review && plan[review.id];
  if (!review || !status || !previous || !review.tasks.some((task) => task.id === taskId)) return plan;
  return { ...plan, [review.id]: { ...previous, [taskId]: status.id } };
}

export function planItems(plan: PrivacyPlan) {
  return reviews.flatMap((review) => {
    const states = plan[review.id];
    if (!states) return [];
    return review.tasks.map((task) => ({
      id: `${review.id}/${task.id}`,
      title: task.title,
      reviewTitle: review.title,
      status: states[task.id] ?? "pending",
    }));
  });
}
