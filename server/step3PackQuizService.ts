import { z } from 'zod';
import type { AuthenticatedPrincipal } from '../src/middleware/auth.ts';
import type { QuizAttemptAnswer, QuizAttemptRecord, ResourceStatus } from '../src/types.ts';

export const CheckAnswerSchema = z.object({
  masterHadithId: z.string().min(1).max(128),
  questionId: z.string().min(1).max(128),
  chosenIndex: z.number().int().min(0).max(10),
  correctIndex: z.number().int().min(0).max(10),
  explanation: z.string().max(2000).default(''),
});

export const CompleteQuizSchema = z.object({
  masterHadithId: z.string().min(1).max(128),
  packId: z.string().max(128).optional(),
  difficulty: z.string().max(32).optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(128),
        chosenIndex: z.number().int().min(0).max(10),
        correctIndex: z.number().int().min(0).max(10),
      })
    )
    .min(1)
    .max(100),
});

export const ReviewTransitionSchema = z.object({
  masterHadithId: z.string().min(1).max(128),
  resourceTypeId: z.string().min(2).max(64),
  nextStatus: z.enum([
    'generated',
    'needs_review',
    'approved',
    'rejected',
    'archived',
    'superseded',
  ]),
  reviewNotes: z.string().max(1000).optional(),
  scope: z.enum(['personal', 'institutional', 'central']).default('personal'),
});

export const LearningPackValidationSchema = z.object({
  id: z.string().max(128).optional(),
  title: z.string().min(2).max(240),
  banglaTitle: z.string().max(240).default(''),
  description: z.string().max(1000).default(''),
  learningObjectives: z.array(z.string().max(240)).max(12).default([]),
  packCategory: z
    .enum([
      'individual',
      'daily_study',
      'weekly_lesson',
      'thematic',
      'classroom_lesson',
      'research_collection',
      'exam_prep',
      'memorisation_pack',
    ])
    .default('thematic'),
  visibility: z
    .enum(['open_signed_in', 'private_draft', 'institution_shared', 'class_assigned'])
    .default('open_signed_in'),
  assignedCircle: z.string().max(160).optional(),
  dueDate: z.string().max(40).optional(),
  items: z
    .array(
      z.object({
        masterHadithId: z.string().min(1).max(128),
        includedResourceTypes: z.array(z.string()).max(10),
        order: z.number().int().min(0).max(200),
      })
    )
    .min(1)
    .max(100),
});

export const QuizGradingService = {
  checkSingleAnswer(input: z.infer<typeof CheckAnswerSchema>) {
    const isCorrect = input.chosenIndex === input.correctIndex;
    return {
      questionId: input.questionId,
      chosenIndex: input.chosenIndex,
      correctIndex: input.correctIndex,
      isCorrect,
      explanation: input.explanation,
      verifiedByServer: true,
    };
  },

  finalizeAttempt(
    input: z.infer<typeof CompleteQuizSchema>,
    userId: string
  ): QuizAttemptRecord {
    const gradedAnswers: QuizAttemptAnswer[] = input.answers.map((a) => ({
      questionId: a.questionId,
      chosenIndex: a.chosenIndex,
      correctIndex: a.correctIndex,
      isCorrect: a.chosenIndex === a.correctIndex,
    }));
    const score = gradedAnswers.filter((a) => a.isCorrect).length;
    const totalQuestions = gradedAnswers.length;
    const percentage = Math.round((score / Math.max(1, totalQuestions)) * 100);

    return {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      masterHadithId: input.masterHadithId,
      packId: input.packId,
      difficulty: input.difficulty,
      score,
      totalQuestions,
      percentage,
      answers: gradedAnswers,
      completedAt: new Date().toISOString(),
    };
  },
};

export const ResourceReviewService = {
  validateReviewTransition(
    input: z.infer<typeof ReviewTransitionSchema>,
    principal?: AuthenticatedPrincipal
  ): { allowed: boolean; reason?: string; reviewerName: string; nextStatus: ResourceStatus } {
    const reviewerName = principal?.name || 'Local Scholar Workspace';
    if (
      (input.scope === 'central' || input.scope === 'institutional') &&
      (input.nextStatus === 'approved' || input.nextStatus === 'rejected')
    ) {
      if (!principal || (!principal.isAdmin && !principal.isReviewer)) {
        return {
          allowed: false,
          reason:
            'Only verified institutional teachers, content reviewers, or platform admins can approve or reject central or institutional resources.',
          reviewerName,
          nextStatus: input.nextStatus,
        };
      }
    }
    return {
      allowed: true,
      reviewerName,
      nextStatus: input.nextStatus,
    };
  },
};
