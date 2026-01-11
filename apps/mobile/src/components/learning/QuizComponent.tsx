/**
 * QuizComponent
 *
 * Interactive quiz component with multiple choice questions.
 * Tracks answers, provides feedback, and calculates scores.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  Pressable,
  Animated,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';

// Question types
export type QuestionType = 'multiple-choice' | 'true-false' | 'fill-blank' | 'ordering';

// Quiz question interface
export interface QuizQuestion {
  id: string;
  type: QuestionType;
  question: string;
  explanation?: string;
  options?: string[];
  correctAnswer: string | string[];
  hints?: string[];
  points: number;
  timeLimit?: number; // seconds
  imageUrl?: string;
}

// User answer interface
export interface UserAnswer {
  questionId: string;
  answer: string | string[];
  isCorrect: boolean;
  timeSpent: number;
  hintsUsed: number;
}

// Quiz result interface
export interface QuizResult {
  score: number;
  maxScore: number;
  percentage: number;
  answers: UserAnswer[];
  timeSpent: number;
  passed: boolean;
  passingScore: number;
}

// Props interface
export interface QuizComponentProps {
  questions: QuizQuestion[];
  passingScore?: number; // percentage
  timeLimit?: number; // total seconds
  showExplanations?: boolean;
  allowRetry?: boolean;
  onComplete?: (result: QuizResult) => void;
  style?: any;
}

/**
 * QuizComponent
 *
 * Interactive quiz with multiple question types.
 */
export const QuizComponent: React.FC<QuizComponentProps> = React.memo((props) => {
  const {
    questions,
    passingScore = 70,
    timeLimit,
    showExplanations = true,
    allowRetry = true,
    onComplete,
    style,
  } = props;

  const theme = useTheme();

  // Quiz state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Map<string, UserAnswer>>(new Map());
  const [showFeedback, setShowFeedback] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const answered = selectedAnswer !== null;

  // Calculate max possible score
  const maxScore = useMemo(() => {
    return questions.reduce((sum, q) => sum + q.points, 0);
  }, [questions]);

  // Handle answer selection
  const handleSelectAnswer = useCallback((answer: string) => {
    if (answered) return;
    setSelectedAnswer(answer);
  }, [answered]);

  // Handle submit answer
  const handleSubmitAnswer = useCallback(() => {
    if (!selectedAnswer || !currentQuestion) return;

    const isCorrect = Array.isArray(currentQuestion.correctAnswer)
      ? currentQuestion.correctAnswer.includes(selectedAnswer)
      : selectedAnswer === currentQuestion.correctAnswer;

    const answer: UserAnswer = {
      questionId: currentQuestion.id,
      answer: selectedAnswer,
      isCorrect,
      timeSpent: 0, // Would be tracked in real implementation
      hintsUsed,
    };

    const newAnswers = new Map(userAnswers);
    newAnswers.set(currentQuestion.id, answer);
    setUserAnswers(newAnswers);
    setShowFeedback(true);
  }, [selectedAnswer, currentQuestion, userAnswers, hintsUsed]);

  // Handle next question
  const handleNext = useCallback(() => {
    if (isLastQuestion) {
      // Show results
      calculateResults();
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowFeedback(false);
      setHintsUsed(0);
    }
  }, [isLastQuestion]);

  // Calculate results
  const calculateResults = useCallback(() => {
    let score = 0;
    const answersArray = Array.from(userAnswers.values());

    answersArray.forEach((answer) => {
      if (answer.isCorrect) {
        const question = questions.find((q) => q.id === answer.questionId);
        score += question?.points || 0;
      }
    });

    const result: QuizResult = {
      score,
      maxScore,
      percentage: (score / maxScore) * 100,
      answers: answersArray,
      timeSpent: 0,
      passed: (score / maxScore) * 100 >= passingScore,
      passingScore,
    };

    setShowResults(true);
    onComplete?.(result);
  }, [userAnswers, maxScore, questions, passingScore, onComplete]);

  // Handle retry
  const handleRetry = useCallback(() => {
    setCurrentIndex(0);
    setUserAnswers(new Map());
    setShowFeedback(false);
    setShowResults(false);
    setSelectedAnswer(null);
    setHintsUsed(0);
    setIsRetrying(true);
  }, []);

  // Handle hint
  const handleHint = useCallback(() => {
    if (!currentQuestion.hints || hintsUsed >= currentQuestion.hints.length) return;
    setHintsUsed((prev) => prev + 1);
  }, [currentQuestion, hintsUsed]);

  // Render current question
  const renderQuestion = () => {
    switch (currentQuestion.type) {
      case 'multiple-choice':
        return (
          <View style={styles.optionsContainer}>
            {currentQuestion.options?.map((option, index) => {
              const letter = String.fromCharCode(65 + index);
              const isSelected = selectedAnswer === option;
              const showCorrect = showFeedback && option === currentQuestion.correctAnswer;
              const showWrong = showFeedback && isSelected && !showCorrect;

              return (
                <Pressable
                  key={index}
                  onPress={() => handleSelectAnswer(option)}
                  style={({ pressed }) => [
                    styles.option,
                    isSelected && styles.optionSelected,
                    showCorrect && styles.optionCorrect,
                    showWrong && styles.optionWrong,
                    pressed && !answered && { opacity: 0.7 },
                  ]}
                >
                  <View style={[
                    styles.optionLetter,
                    isSelected && styles.optionLetterSelected,
                    showCorrect && styles.optionLetterCorrect,
                    showWrong && styles.optionLetterWrong,
                  ]}>
                    <Text style={[
                      styles.optionLetterText,
                      (isSelected || showCorrect || showWrong) && { color: '#FFFFFF' },
                    ]}>
                      {letter}
                    </Text>
                  </View>
                  <Text style={[
                    styles.optionText,
                    (isSelected || showCorrect || showWrong) && styles.optionTextBold,
                  ]}>
                    {option}
                  </Text>
                  {showCorrect && <Text style={styles.optionIcon}>✓</Text>}
                  {showWrong && <Text style={styles.optionIcon}>✗</Text>}
                </Pressable>
              );
            })}
          </View>
        );

      case 'true-false':
        return (
          <View style={styles.optionsContainer}>
            {['True', 'False'].map((option) => {
              const isSelected = selectedAnswer === option;
              const isCorrect = (option === 'True') === (currentQuestion.correctAnswer === true);
              const showResult = showFeedback;

              return (
                <Pressable
                  key={option}
                  onPress={() => handleSelectAnswer(option)}
                  style={({ pressed }) => [
                    styles.option,
                    styles.trueFalseOption,
                    isSelected && styles.optionSelected,
                    showResult && isCorrect && styles.optionCorrect,
                    showResult && !isCorrect && isSelected && styles.optionWrong,
                    pressed && !answered && { opacity: 0.7 },
                  ]}
                >
                  <Text style={[
                    styles.trueFalseText,
                    (isSelected || showResult) && styles.optionTextBold,
                  ]}>
                    {option}
                  </Text>
                  {showResult && isCorrect && <Text style={styles.optionIcon}>✓</Text>}
                  {showResult && !isCorrect && isSelected && <Text style={styles.optionIcon}>✗</Text>}
                </Pressable>
              );
            })}
          </View>
        );

      default:
        return <Text style={styles.unsupportedText}>Unsupported question type</Text>;
    }
  };

  // Render results
  if (showResults) {
    const result = useMemo(() => {
      let score = 0;
      const answersArray = Array.from(userAnswers.values());

      answersArray.forEach((answer) => {
        if (answer.isCorrect) {
          const question = questions.find((q) => q.id === answer.questionId);
          score += question?.points || 0;
        }
      });

      return {
        score,
        maxScore,
        percentage: Math.round((score / maxScore) * 100),
        passed: (score / maxScore) * 100 >= passingScore,
      };
    }, [userAnswers, maxScore, questions, passingScore]);

    return (
      <Card padding="lg" style={style}>
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsIcon}>{result.passed ? '🎉' : '😓'}</Text>
          <Text style={styles.resultsTitle}>
            {result.passed ? 'Congratulations!' : 'Keep Trying!'}
          </Text>
          <Text style={styles.resultsScore}>
            {result.score} / {result.maxScore} points
          </Text>
          <Text style={[
            styles.resultsPercentage,
            { color: result.passed ? '#4CAF50' : '#F44336' },
          ]}>
            {result.percentage}%
          </Text>

          {/* Answer breakdown */}
          <View style={styles.breakdown}>
            {questions.map((question, index) => {
              const answer = userAnswers.get(question.id);
              if (!answer) return null;

              return (
                <View key={question.id} style={styles.breakdownItem}>
                  <Text style={[
                    styles.breakdownIcon,
                    { color: answer.isCorrect ? '#4CAF50' : '#F44336' },
                  ]}>
                    {answer.isCorrect ? '✓' : '✗'}
                  </Text>
                  <Text style={styles.breakdownQuestion}>
                    Question {index + 1}
                  </Text>
                  {showExplanations && question.explanation && (
                    <Text style={styles.breakdownExplanation}>
                      {question.explanation}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>

          {allowRetry && !result.passed && (
            <Pressable
              onPress={handleRetry}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </Pressable>
          )}
        </View>
      </Card>
    );
  }

  return (
    <Card padding="lg" style={style}>
      {/* Progress */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((currentIndex + (answered ? 1 : 0)) / totalQuestions) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {totalQuestions}
        </Text>
      </View>

      {/* Question */}
      <ScrollView style={styles.questionContainer}>
        <Text style={styles.questionPoints}>{currentQuestion.points} pts</Text>
        <Text style={styles.questionText}>{currentQuestion.question}</Text>

        {renderQuestion()}

        {/* Feedback */}
        {showFeedback && currentQuestion.explanation && showExplanations && (
          <View style={[
            styles.feedback,
            userAnswers.get(currentQuestion.id)?.isCorrect
              ? styles.feedbackCorrect
              : styles.feedbackWrong,
          ]}>
            <Text style={styles.feedbackTitle}>
              {userAnswers.get(currentQuestion.id)?.isCorrect ? 'Correct!' : 'Incorrect'}
            </Text>
            <Text style={styles.feedbackText}>{currentQuestion.explanation}</Text>
          </View>
        )}

        {/* Hint */}
        {currentQuestion.hints && hintsUsed > 0 && (
          <View style={styles.hint}>
            <Text style={styles.hintText}>💡 {currentQuestion.hints[hintsUsed - 1]}</Text>
          </View>
        )}
      </ScrollView>

      {/* Actions */}
      <View style={styles.actions}>
        {/* Hint button */}
        {currentQuestion.hints && hintsUsed < currentQuestion.hints.length && !answered && (
          <Pressable
            onPress={handleHint}
            style={({ pressed }) => [
              styles.hintButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.hintButtonText}>💡 Hint</Text>
          </Pressable>
        )}

        <View style={styles.mainActions}>
          {!answered ? (
            <Pressable
              onPress={handleSubmitAnswer}
              disabled={!selectedAnswer}
              style={({ pressed }) => [
                styles.submitButton,
                !selectedAnswer && styles.submitButtonDisabled,
                pressed && selectedAnswer && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.submitButtonText}>Submit Answer</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleNext}
              style={({ pressed }) => [
                styles.nextButton,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.nextButtonText}>
                {isLastQuestion ? 'See Results' : 'Next Question'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Card>
  );
});

QuizComponent.displayName = 'QuizComponent';

// Quick quiz component (simplified, single question)
export interface QuickQuizProps {
  question: string;
  options: string[];
  correctAnswer: number;
  onAnswer: (correct: boolean) => void;
  explanation?: string;
  style?: any;
}

export const QuickQuiz: React.FC<QuickQuizProps> = React.memo((props) => {
  const {
    question,
    options,
    correctAnswer,
    onAnswer,
    explanation,
    style,
  } = props;

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);

  const handlePress = (index: number) => {
    if (showResult) return;

    setSelectedIndex(index);
    const isCorrect = index === correctAnswer;
    setShowResult(true);
    onAnswer(isCorrect);
  };

  return (
    <Card padding="md" style={style}>
      <Text style={styles.quickQuestionText}>{question}</Text>

      <View style={styles.quickOptions}>
        {options.map((option, index) => {
          const isSelected = selectedIndex === index;
          const isCorrect = index === correctAnswer;

          return (
            <Pressable
              key={index}
              onPress={() => handlePress(index)}
              style={({ pressed }) => [
                styles.quickOption,
                isSelected && showResult && isCorrect && styles.quickOptionCorrect,
                isSelected && showResult && !isCorrect && styles.quickOptionWrong,
                pressed && !showResult && { opacity: 0.7 },
              ]}
            >
              <Text style={[
                styles.quickOptionText,
                isSelected && showResult && { fontWeight: '700' },
              ]}>
                {option}
              </Text>
              {isSelected && showResult && (
                <Text style={styles.quickOptionIcon}>
                  {isCorrect ? '✓' : '✗'}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {showResult && explanation && (
        <View style={[
          styles.quickFeedback,
          selectedIndex === correctAnswer ? styles.quickFeedbackCorrect : styles.quickFeedbackWrong,
        ]}>
          <Text style={styles.quickFeedbackText}>{explanation}</Text>
        </View>
      )}
    </Card>
  );
});

QuickQuiz.displayName = 'QuickQuiz';

const styles = StyleSheet.create({
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2196F3',
  },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  questionContainer: {
    flex: 1,
    marginBottom: 16,
  },
  questionPoints: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
    marginBottom: 8,
  },
  questionText: {
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: 20,
  },
  optionsContainer: {
    gap: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    borderColor: '#2196F3',
    backgroundColor: '#E3F2FD',
  },
  optionCorrect: {
    borderColor: '#4CAF50',
    backgroundColor: '#E8F5E9',
  },
  optionWrong: {
    borderColor: '#F44336',
    backgroundColor: '#FFEBEE',
  },
  optionLetter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionLetterSelected: {
    backgroundColor: '#2196F3',
  },
  optionLetterCorrect: {
    backgroundColor: '#4CAF50',
  },
  optionLetterWrong: {
    backgroundColor: '#F44336',
  },
  optionLetterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  optionTextBold: {
    fontWeight: '600',
  },
  optionIcon: {
    fontSize: 18,
    marginLeft: 8,
  },
  trueFalseOption: {
    justifyContent: 'center',
    padding: 16,
  },
  trueFalseText: {
    fontSize: 16,
    fontWeight: '600',
  },
  unsupportedText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  feedback: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
  },
  feedbackCorrect: {
    backgroundColor: '#E8F5E9',
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  feedbackWrong: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 4,
    borderLeftColor: '#F44336',
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 18,
  },
  hint: {
    marginTop: 12,
    padding: 10,
    backgroundColor: '#FFF8E1',
    borderRadius: 8,
  },
  hintText: {
    fontSize: 13,
    color: '#F57C00',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hintButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFF8E1',
    borderRadius: 8,
  },
  hintButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F57C00',
  },
  mainActions: {
    flex: 1,
  },
  submitButton: {
    backgroundColor: '#2196F3',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  nextButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  nextButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  resultsContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  resultsIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  resultsTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
  },
  resultsScore: {
    fontSize: 32,
    fontWeight: '700',
    color: '#2196F3',
    marginBottom: 4,
  },
  resultsPercentage: {
    fontSize: 48,
    fontWeight: '700',
    marginBottom: 24,
  },
  breakdown: {
    width: '100%',
    gap: 12,
    marginBottom: 24,
  },
  breakdownItem: {
    padding: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  breakdownIcon: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  breakdownQuestion: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  breakdownExplanation: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  retryButton: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Quick quiz styles
  quickQuestionText: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 16,
  },
  quickOptions: {
    gap: 8,
  },
  quickOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
  },
  quickOptionCorrect: {
    backgroundColor: '#E8F5E9',
  },
  quickOptionWrong: {
    backgroundColor: '#FFEBEE',
  },
  quickOptionText: {
    fontSize: 14,
  },
  quickOptionIcon: {
    fontSize: 16,
  },
  quickFeedback: {
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
  },
  quickFeedbackCorrect: {
    backgroundColor: '#E8F5E9',
  },
  quickFeedbackWrong: {
    backgroundColor: '#FFEBEE',
  },
  quickFeedbackText: {
    fontSize: 13,
  },
});

export default QuizComponent;
