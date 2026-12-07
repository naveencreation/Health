import {
  beginTrainingSync,
  isTrainingSyncBlocked,
  pauseTrainingSync,
  resumeTrainingSync,
} from '../syncBarrier';

it('waits for in-flight sync and prevents new work until resumed', async () => {
  const finish = beginTrainingSync('barrier-user')!;
  expect(isTrainingSyncBlocked('barrier-user')).toBe(false);
  let paused = false;
  const pending = pauseTrainingSync('barrier-user').then(value => {
    paused = value;
  });
  expect(isTrainingSyncBlocked('barrier-user')).toBe(true);
  expect(beginTrainingSync('barrier-user')).toBeNull();
  expect(paused).toBe(false);
  finish();
  await pending;
  expect(paused).toBe(true);
  resumeTrainingSync('barrier-user');
  expect(isTrainingSyncBlocked('barrier-user')).toBe(false);
  const next = beginTrainingSync('barrier-user');
  expect(next).not.toBeNull();
  next?.();
});

it('reports a timeout without allowing another sync', async () => {
  const finish = beginTrainingSync('slow-user')!;
  expect(await pauseTrainingSync('slow-user', 1)).toBe(false);
  expect(isTrainingSyncBlocked('slow-user')).toBe(true);
  expect(beginTrainingSync('slow-user')).toBeNull();
  finish();
  resumeTrainingSync('slow-user');
  expect(isTrainingSyncBlocked('slow-user')).toBe(false);
});

it('tracks reference-counted nested sync operations before resolving pauseTrainingSync', async () => {
  const finishA = beginTrainingSync('nested-user')!;
  const finishB = beginTrainingSync('nested-user')!;
  let paused = false;
  const pending = pauseTrainingSync('nested-user', 500).then(v => {
    paused = v;
  });
  finishA();
  await Promise.resolve();
  expect(paused).toBe(false);
  finishB();
  await pending;
  expect(paused).toBe(true);
  resumeTrainingSync('nested-user');
});
