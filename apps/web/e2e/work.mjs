import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { base, out, step, suite, user, nav } from './helpers.mjs';

const api = fileURLToPath(new URL('../../api', import.meta.url));
const tsx = fileURLToPath(new URL('../../../node_modules/tsx/dist/cli.mjs', import.meta.url));

await suite(async () => {
  const teacher = await user('Sensei', 'teacher');
  const student = await user('Gakusei', 'student');
  await teacher.goto(`${base}/teacher/new`);
  await teacher.getByLabel('Title').fill('Work Course');
  await teacher.getByLabel('Description').fill('Course used by the phase three test');
  await teacher.getByRole('button', { name: 'Next' }).click();
  await teacher.getByLabel('1. Lesson title').fill('Alpha lesson');
  await teacher.getByRole('button', { name: '+ Add lesson' }).click();
  await teacher.getByLabel('2. Lesson title').fill('Beta lesson');
  await teacher.getByRole('button', { name: 'Next' }).click();
  await teacher.getByRole('button', { name: 'Create course' }).click();
  await teacher.waitForURL(/courses\/[a-f0-9]{24}/);
  await student.goto(teacher.url());
  await student.getByRole('button', { name: 'Enroll' }).click();
  await student.getByText(/Enrolled ·/).waitFor();

  await nav(teacher, 'Teacher area');
  await teacher.getByLabel('Class name').fill('Weekly Q&A');
  await teacher.getByLabel('Starts at').fill('2027-02-01T20:00');
  await teacher.getByRole('button', { name: 'Schedule', exact: true }).click();
  await teacher.getByText('Class scheduled').waitFor();
  await teacher.getByLabel('Assignment name').fill('Essay one');
  await teacher.getByLabel('Maximum score').fill('10');
  await teacher.getByRole('button', { name: 'Assign', exact: true }).click();
  await teacher.getByText('Assignment created').waitFor();
  step('schedule class + assignment');
  await nav(student, 'Assignments');
  await student.getByLabel('Your answer').fill('My essay');
  await student.getByRole('button', { name: 'Submit' }).click();
  await student.getByText('waiting for grading').waitFor();
  await nav(teacher, 'Assignments');
  await teacher.getByRole('button', { name: '1 submissions, 1 to grade' }).click();
  await teacher.getByLabel('Score').fill('9');
  await teacher.getByLabel('Feedback').fill('Nice work');
  await teacher.getByRole('button', { name: 'Save grade' }).click();
  await teacher.getByRole('button', { name: '1 submissions, 0 to grade' }).waitFor();
  await student.reload();
  await student.getByText('Your score: 9 / 10').waitFor();
  step('submit + grade');

  const admin = await user('Root', 'student');
  execFileSync(process.execPath, [tsx, 'src/db/make-admin.ts', 'root@e2e.test'], { cwd: api });
  await admin.getByRole('button', { name: 'Log out' }).click();
  await admin.waitForURL('**/login');
  await admin.getByLabel('Email').fill('root@e2e.test');
  await admin.getByLabel('Password').fill('password123');
  await admin.getByRole('button', { name: 'Log in' }).click();
  await admin.waitForURL('**/dashboard');
  await nav(admin, 'Admin area');
  await admin.getByLabel('Tag name').fill('Core');
  await admin.getByRole('button', { name: 'Add tag' }).click();
  await admin.getByRole('button', { name: /^Core/ }).waitFor();
  await admin.getByRole('checkbox', { name: 'Alpha lesson' }).check();
  await admin.getByRole('combobox', { name: 'Tag', exact: true }).click();
  await admin.getByRole('option', { name: 'Core' }).click();
  await admin.getByRole('button', { name: 'Add to selected' }).click();
  await admin.getByRole('cell', { name: 'Core' }).waitFor();
  await admin.screenshot({ path: `${out}/admin.png` });
  await admin.getByRole('button', { name: /^Core/ }).click({ position: { x: 10, y: 10 } });
  await admin.getByText('1 lessons, 1 selected').waitFor();
  step('tags: create, bulk apply, filter');

  await nav(teacher, 'Boards');
  await teacher.getByLabel('New board name').fill('Sprint');
  await teacher.getByRole('button', { name: 'Create board' }).click();
  await teacher.waitForURL(/boards\/[a-f0-9]{24}/);
  const col = (p, name) => p.getByRole('region', { name, exact: true });
  const titles = (p, name) => col(p, name).locator('li').allInnerTexts();
  const expectTitles = async (p, name, want) => {
    for (let i = 0; i < 50; i++) {
      const got = (await titles(p, name)).map((s) => s.trim());
      if (JSON.stringify(got) === JSON.stringify(want)) return;
      await p.waitForTimeout(100);
    }
    throw new Error(`${name}: got ${JSON.stringify(await titles(p, name))}, want ${JSON.stringify(want)}`);
  };
  for (const c of ['one', 'two', 'three']) {
    await teacher.getByLabel('Add a card To do').fill(c);
    await teacher.getByLabel('Add a card To do').press('Enter');
    await col(teacher, 'To do').getByRole('button', { name: c }).waitFor();
  }
  await teacher.getByLabel('Add member…').fill('Gaku');
  await teacher.getByRole('button', { name: 'Gakusei' }).click();
  await teacher.getByText('Gakusei · Editor').waitFor();
  await student.goto(teacher.url());
  await expectTitles(student, 'To do', ['one', 'two', 'three']);

  const card = (p, c) => p.locator('li').filter({ hasText: c });
  await card(teacher, 'three').dragTo(card(teacher, 'one'));
  await expectTitles(teacher, 'To do', ['three', 'one', 'two']);
  await card(teacher, 'one').dragTo(col(teacher, 'Done'), { targetPosition: { x: 100, y: 200 } });
  await expectTitles(teacher, 'Done', ['one']);
  await expectTitles(student, 'Done', ['one']);
  step('drag card, other member sees it live');
  await col(teacher, 'Done').getByRole('heading').dragTo(col(teacher, 'To do'));
  await teacher.waitForTimeout(800);
  await teacher.reload();
  await col(teacher, 'To do').waitFor();
  const order = await teacher.locator('section[aria-label] h2').allInnerTexts();
  if (order[0] !== 'Done') throw new Error('column order ' + order);
  await expectTitles(teacher, 'To do', ['three', 'two']);
  step('drag column, order persists');
  await card(teacher, 'two').getByRole('button').click();
  await teacher.getByLabel('Card title').fill('two updated');
  await teacher.getByLabel('Assignee').selectOption({ label: 'Gakusei' });
  await teacher.getByRole('button', { name: 'Save' }).click();
  await col(student, 'To do').getByText('@Gakusei').waitFor();
  await teacher.screenshot({ path: `${out}/board.png` });
  step('edit + assign');
});
