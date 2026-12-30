import { base, out, step, suite, user } from './helpers.mjs';

await suite(async () => {
  const t = await user('Ms Tanaka', 'teacher');
  await t.goto(`${base}/teacher/new`);
  await t.getByLabel('Title').fill('E2E Course');
  await t.getByLabel('Description').fill('Created by the browser test');
  await t.getByRole('button', { name: 'Next' }).click();
  await t.getByLabel('1. Lesson title').fill('First lesson');
  await t.getByRole('button', { name: 'Next' }).click();
  await t.waitForTimeout(500);
  if (!t.url().endsWith('/teacher/new')) throw new Error('wizard submitted before step 3');
  await t.getByLabel('Start time (optional)').fill('2027-01-15T19:00');
  await t.getByRole('button', { name: 'Create course' }).click();
  await t.waitForURL(/courses\/[a-f0-9]{24}/);
  step('teacher wizard');

  const s = await user('Thuong', 'student');
  await s.goto(`${base}/courses`);
  await s.getByRole('heading', { name: 'E2E Course' }).click();
  await s.getByRole('button', { name: 'Enroll' }).click();
  await s.getByRole('button', { name: 'Mark as done' }).click();
  await s.getByText('Enrolled · 100%').waitFor();
  step('enroll + complete');
  await s.getByRole('link', { name: 'Dashboard' }).click();
  await s.locator('.recharts-bar-rectangle').first().waitFor();
  await s.getByText('Points: 10').waitFor();
  await s.waitForTimeout(800);
  await s.screenshot({ path: `${out}/dashboard.png` });
  step('dashboard chart + schedule');

  await s.getByRole('link', { name: 'Placement test' }).click();
  await s.getByRole('button', { name: 'Start or resume' }).click();
  await s.getByLabel('goes').check();
  await s.getByLabel('Your answer').first().fill('was');
  await s.getByLabel('Your answer').first().blur();
  await s.waitForTimeout(500);
  await s.reload();
  await s.getByRole('button', { name: 'Start or resume' }).click();
  if (!(await s.getByLabel('goes').isChecked())) throw new Error('radio not resumed');
  if ((await s.getByLabel('Your answer').first().inputValue()) !== 'was') throw new Error('text not resumed');
  step('test autosave + resume');
  // Gõ rồi bấm Submit ngay: câu cuối vẫn phải được tính.
  await s.getByLabel('Your answer').nth(1).fill('cheap');
  await s.getByRole('button', { name: 'Submit' }).click();
  await s.getByText('30 / 80').waitFor();
  await s.screenshot({ path: `${out}/result.png` });
  step('submit + result');

  await s.getByRole('link', { name: 'Ranking' }).click();
  await s.getByRole('listitem').filter({ hasText: 'Thuong' }).filter({ hasText: '40' }).waitFor();
  await s.getByRole('link', { name: 'Settings' }).click();
  await s.getByLabel('Display name').fill('Thuong TV');
  await s.locator('select[name=locale]').selectOption('ja');
  await s.getByRole('button', { name: 'Save' }).click();
  await s.waitForURL('**/ja/settings');
  await s.getByRole('heading', { name: '設定' }).waitFor();
  step('ranking + profile + ja');
  await s.getByLabel('現在のパスワード').fill('password123');
  await s.getByLabel('新しいパスワード（8文字以上）').fill('password456');
  await s.getByRole('button', { name: '変更する' }).click();
  await s.waitForURL('**/login**');
  step('change password');
});
