/**
 * Statistiques de progression. Tout est calculé à partir des conversations et
 * du vocabulaire enregistrés : aucun compteur séparé qui pourrait se désynchroniser.
 */
import { activeDuration, isStarted } from './conversation.js';
import { dayKey, lastDays, startOfWeek } from './dates.js';
import { tokenize } from './text.js';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** Jours consécutifs avec au moins un message envoyé (aujourd'hui, ou hier si rien encore aujourd'hui). */
export function currentStreak(activeDays, now = Date.now()) {
  const days = new Set(activeDays);
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Série actuelle, calculée rapidement (barre latérale, mise à jour à chaque message). */
export function streakOf(conversations, now = Date.now()) {
  const days = new Set();
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.role === 'user') days.add(dayKey(message.at));
    }
  }
  return currentStreak(days, now);
}

export function computeStats({ conversations, vocabulary, now = Date.now() }) {
  const started = conversations.filter(isStarted);
  const weekStart = startOfWeek(now);
  const entries = Object.values(vocabulary);

  const words = new Set();
  const activeDays = new Set();
  const messagesPerDay = new Map();
  const categories = new Map();

  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.role === 'character') {
        tokenize(message.text).forEach((word) => words.add(word));
      } else {
        const key = dayKey(message.at);
        activeDays.add(key);
        messagesPerDay.set(key, (messagesPerDay.get(key) ?? 0) + 1);
      }
    }
    for (const analysis of conversation.analyses) {
      if (analysis.status !== 'done' || now - analysis.at > MONTH_MS) continue;
      for (const error of analysis.result.errors) {
        if (error.importance === 'low') continue;
        const current = categories.get(error.category) ?? { category: error.category, count: 0, example: error };
        current.count += 1;
        current.example = error; // la plus récente
        categories.set(error.category, current);
      }
    }
  }

  return {
    conversations: started.length,
    wordsEncountered: words.size,
    expressions: entries.filter((entry) => entry.type === 'expression').length,
    vocabularyWords: entries.filter((entry) => entry.type === 'word').length,
    totalTime: started.reduce((sum, conversation) => sum + activeDuration(conversation), 0),
    streak: currentStreak(activeDays, now),
    activeToday: activeDays.has(dayKey(now)),
    conversationsThisWeek: started.filter((conversation) => conversation.createdAt >= weekStart).length,
    newVocabularyThisWeek: entries.filter((entry) => entry.firstSeenAt >= weekStart).length,
    lastSevenDays: lastDays(now, 7).map((day) => ({ day, messages: messagesPerDay.get(dayKey(day)) ?? 0 })),
    focusAreas: [...categories.values()].sort((a, b) => b.count - a.count).slice(0, 4),
  };
}
