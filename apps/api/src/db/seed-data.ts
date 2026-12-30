const lesson = (title: string, type: string, skill: string, content: string) => ({
  title,
  type,
  skill,
  content,
});

export const courses = [
  {
    title: 'English Grammar Foundations',
    description: 'Tenses, articles and sentence structure for everyday communication.',
    level: 'beginner',
    lessons: [
      lesson('Present simple vs continuous', 'reading', 'grammar', 'Use the present simple for habits: "I work every day". Use the continuous for actions happening now: "I am working".'),
      lesson('Past tenses', 'reading', 'grammar', 'Past simple describes finished actions. Past continuous describes an action in progress: "I was reading when you called".'),
      lesson('Articles a / an / the', 'quiz', 'grammar', 'Use "a/an" for something new and "the" for something already known.'),
    ],
  },
  {
    title: 'Vocabulary for Work',
    description: 'Words and phrases for meetings, email and daily stand-ups.',
    level: 'intermediate',
    lessons: [
      lesson('Meeting phrases', 'video', 'vocabulary', '"Let\'s get started", "Could you elaborate?", "Let\'s take this offline".'),
      lesson('Writing clear email', 'reading', 'vocabulary', 'State the purpose first, then context, then the action you need.'),
      lesson('Reading a project brief', 'reading', 'reading', 'Find the goal, the deadline and the owner before reading the details.'),
    ],
  },
  {
    title: 'Listening Practice',
    description: 'Short conversations to train your ear.',
    level: 'beginner',
    lessons: [
      lesson('Numbers and times', 'video', 'listening', 'Listen for the difference between "fifteen" and "fifty".'),
      lesson('Directions', 'video', 'listening', '"Turn left", "go straight", "it is on your right".'),
      lesson('Skimming articles', 'reading', 'reading', 'Read the title, first and last paragraph to get the main idea.'),
    ],
  },
];

const q = (
  type: 'mcq' | 'fill_blank' | 'listening',
  skill: string,
  prompt: string,
  answer: string,
  options: string[] = [],
  speechText: string | null = null,
) => ({ type, skill, prompt, answer, options, speechText, points: 10 });

export const questions = [
  q('mcq', 'grammar', 'She ___ to work every day.', 'goes', ['go', 'goes', 'going', 'gone']),
  q('fill_blank', 'grammar', 'I ___ (be) reading when you called.', 'was'),
  q('mcq', 'vocabulary', 'Which word means "to postpone"?', 'put off', ['put on', 'put off', 'put up', 'put in']),
  q('fill_blank', 'vocabulary', 'The opposite of "expensive" is ___.', 'cheap'),
  q('listening', 'listening', 'What time does the meeting start?', '3:15', ['3:15', '3:50', '2:15', '4:15'], 'The meeting starts at a quarter past three.'),
  q('listening', 'listening', 'Where is the station?', 'on the right', ['on the left', 'on the right', 'behind you', 'upstairs'], 'Go straight, and the station is on your right.'),
  q('mcq', 'reading', '"The office is closed on Friday for maintenance." Why is it closed?', 'maintenance', ['holiday', 'maintenance', 'weather', 'a meeting']),
  q('mcq', 'reading', '"Submit the report no later than noon." When is it due?', 'by 12:00', ['after 12:00', 'by 12:00', 'at midnight', 'next week']),
];
