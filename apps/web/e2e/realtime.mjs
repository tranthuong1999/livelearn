import { base, out, step, suite, user, nav } from './helpers.mjs';

const playing = (p, testid) =>
  p.waitForFunction((id) => document.querySelector(`[data-testid=${id}]`)?.videoWidth > 0, testid);

await suite(async () => {
  const teacher = await user('Sensei', 'teacher');
  const student = await user('Gakusei', 'student');

  await nav(teacher, 'Messages');
  await teacher.getByLabel('Find people…').fill('Gaku');
  await teacher.getByRole('button', { name: 'Gakusei' }).click();
  const box = teacher.getByLabel('Type a message');
  for (let i = 1; i <= 3; i++) { await box.fill(`hello ${i}`); await box.press('Enter'); }
  await student.locator('aside').first().getByRole('link', { name: /Messages\s*3/ }).waitFor();
  step('unread badge live');
  await nav(student, 'Messages');
  await student.getByRole('button', { name: /Sensei/ }).click();
  await student.getByRole('paragraph').filter({ hasText: 'hello 3' }).waitFor();
  await student.getByLabel('Type a message').fill('reply from student');
  await student.getByLabel('Type a message').press('Enter');
  await teacher.getByRole('paragraph').filter({ hasText: 'reply from student' }).waitFor();
  await student.locator('aside').first().getByRole('link', { name: 'Messages', exact: true }).waitFor();
  step('realtime chat both ways, unread cleared');
  await student.context().setOffline(true);
  await box.fill('while offline'); await box.press('Enter');
  await student.context().setOffline(false);
  await student.reload();
  await student.getByRole('button', { name: /Sensei/ }).click();
  await student.getByRole('paragraph').filter({ hasText: 'while offline' }).waitFor();
  step('history after reload');

  await teacher.getByRole('button', { name: 'Video call' }).click();
  await student.getByRole('button', { name: 'Accept' }).click();
  await playing(teacher, 'remote-video');
  await playing(student, 'remote-video');
  await teacher.screenshot({ path: `${out}/call.png` });
  step('video call media both directions');
  await student.getByRole('button', { name: 'Hang up' }).click();
  await teacher.getByText('Call ended').waitFor();
  await nav(teacher, 'Calls');
  await teacher.getByText(/Completed/).waitFor();
  step('hang up + history');

  await nav(teacher, 'Teacher area');
  await teacher.getByRole('link', { name: 'Create a course' }).click();
  await teacher.getByLabel('Title').fill('Live Kanji');
  await teacher.getByLabel('Description').fill('A live class for the browser test');
  await teacher.getByRole('button', { name: 'Next' }).click();
  await teacher.getByLabel('1. Lesson title').fill('Lesson one');
  await teacher.getByRole('button', { name: 'Next' }).click();
  await teacher.getByRole('button', { name: 'Create course' }).click();
  await teacher.waitForURL(/courses\/[a-f0-9]{24}/);
  const courseUrl = teacher.url();
  await student.goto(courseUrl);
  await student.getByRole('button', { name: 'Enroll' }).click();
  await student.getByText(/Enrolled ·/).waitFor();
  await teacher.getByRole('button', { name: 'Open a live class now' }).click();
  await teacher.waitForURL(/classroom\//);
  const classUrl = teacher.url();
  await student.goto(classUrl);
  await student.getByTestId('phase').filter({ hasText: 'Waiting room' }).waitFor();
  await teacher.getByRole('button', { name: 'Turn on camera and mic' }).click();
  await teacher.getByRole('button', { name: 'Start class' }).click();
  await student.getByTestId('phase').filter({ hasText: 'Live' }).waitFor();
  await playing(student, 'class-video');
  await teacher.getByText('Students (1)').waitFor();
  step('livestream reaches student');
  await student.getByLabel('Question').check();
  await student.getByLabel('Say something').fill('How do you read this?');
  await student.getByRole('button', { name: 'Send' }).click();
  await teacher.getByRole('button', { name: 'Pin', exact: true }).click();
  await teacher.getByRole('button', { name: 'Unpin' }).waitFor();
  await student.getByRole('button', { name: '👏' }).click();
  await teacher.locator('span.animate-bounce').first().waitFor();
  step('question, pin, reaction');
  await student.screenshot({ path: `${out}/class.png` });

  await teacher.reload();
  await student.getByTestId('phase').filter({ hasText: 'Connecting to teacher' }).waitFor();
  await teacher.getByRole('button', { name: 'Turn on camera and mic' }).click();
  await student.getByTestId('phase').filter({ hasText: 'Live' }).waitFor();
  await playing(student, 'class-video');
  step('teacher drop and recover');
  await teacher.getByRole('button', { name: 'Mute', exact: true }).click();
  await student.getByText('The teacher muted you.').waitFor();
  await teacher.getByRole('button', { name: 'Unmute', exact: true }).click();
  await teacher.getByRole('button', { name: 'End class' }).click();
  await student.getByText('This class has ended.').waitFor();
  step('mute, end class');
  await teacher.getByRole('link', { name: 'Go to replay' }).click();
  await teacher.getByLabel('Recording video URL (https://…)').fill('https://example.com/a.mp4');
  await teacher.getByRole('button', { name: 'Save' }).click();
  await teacher.locator('video[src="https://example.com/a.mp4"]').waitFor({ state: 'attached' });
  step('replay url saved');
});
