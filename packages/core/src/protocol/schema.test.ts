import { beforeEach, describe, expect, it } from 'vitest';
import { makePerson, type Person, type Row, SchemaStrand } from '../testing/schema-strand.js';
import { signValues } from './sign.js';
import { signedFields, withdrawInviteFields } from './signed-fields.js';

// Ann founded the strand, Bob and Carla are members, and Eve is an outsider.
const [ann, bob, carla, eve] = [makePerson(), makePerson(), makePerson(), makePerson()];
let strand: SchemaStrand;

const player = (keeper: Person, id = keeper.key, name = 'x'): Row =>
  ({ Id: id, KeeperKey: keeper.key, Name: name, Avatar: null, Revision: 1 });
const activity = (creator: Person, id: string, type = 'regular'): Row =>
  ({ Id: id, Type: type, Name: id, Settings: '{}', CreatorKey: creator.key, CreatedAt: 't', Revision: 1 });
const score = (id: string, round: number, revision: number, points: number | null): Row =>
  ({ ActivityId: 'g', PlayerId: id, Round: round, Revision: revision, Points: points, At: 't' });
const vouch = (by: Person, id: string, revision = 1, step = 1, confirmed = 1): Row => ({
  ActivityId: 'g', PlayerId: id, Round: 1, Revision: revision, VerifierKey: by.key, Step: step, Confirmed: confirmed, At: 't',
});
const takePart = (id: string, suspended = 0, revision = 1): Row =>
  ({ ActivityId: 'g', PlayerId: id, Suspended: suspended, Revision: revision });

/** Refused, and by the rule we expect. */
const refused = (write: Promise<void>, rule: string | RegExp): Promise<void> => expect(write).rejects.toThrow(rule);

beforeEach(async () => {
  strand = await SchemaStrand.create([ann, bob, carla], [ann]);
  for (const p of [ann, bob, carla]) await strand.insert('Player', p, player(p));
  await strand.insert('Player', bob, player(bob, 'joe', 'Grandpa Joe'));
  await strand.insert('Activity', ann, activity(ann, 'g'));
});

describe('the strand and its players', () => {
  const name = (revision: number): Row => ({ Name: 'Rummy', Revision: revision });

  it('is named by a manager only', async () => {
    await refused(strand.insert('StrandInfo', bob, name(1), { SignerKey: bob.key }), 'ByManager');
    await strand.insert('StrandInfo', ann, name(1), { SignerKey: ann.key });
  });

  it('gives each member one player, which only they can create', async () => {
    await refused(strand.insert('Player', ann, player(ann)), /unique|primary key/i);
    await refused(strand.insert('Player', eve, player(eve)), 'ByKeeper');
    await refused(strand.insert('Player', ann, player(bob, 'q')), 'ByKeeper');
    const dan = makePerson();
    await strand.exec('insert into Strand.Member values (?)', [dan.key]);
    await refused(strand.insert('Player', ann, player(ann, dan.key)), 'IdNotAnotherMember');
  });

  it('lets only the keeper change a player, and never with an old revision', async () => {
    const renamed = (revision: number): Row => ({ ...player(ann, ann.key, 'Annie'), Revision: revision });
    await strand.update('Player', ann, renamed(2), { Id: ann.key });
    await refused(strand.update('Player', ann, renamed(1), { Id: ann.key }), 'NextRevision');
    await refused(strand.update('Player', bob, renamed(3), { Id: ann.key }), 'ByKeeper');
    await refused(strand.exec('delete from App.Player'), 'NoDelete');
  });
});

describe('manager invitations', () => {
  const invite = (by: Person, key: Person): Promise<void> =>
    strand.insert('ManagerInvite', by, { Key: key.key, ExpiresAt: 't', SignerKey: by.key });
  const claim = (key: Person, by: Person, signer = key): Promise<void> =>
    strand.insert('ManagerClaim', signer, { InviteKey: key.key, MemberKey: by.key });
  const withdraw = (by: Person, key: Person): Promise<void> => strand.exec(
    'delete from App.ManagerInvite with context ManagerKey = ?, ManagerSignature = ? where Key = ?',
    [by.key, signValues(by, withdrawInviteFields(key.key)), key.key],
  );

  it('come from a manager and work once, for a member holding the link', async () => {
    const key = makePerson();
    await refused(invite(bob, key), 'ByManager');
    await invite(ann, key);
    await refused(claim(key, bob, bob), 'ByInvitee');
    await refused(claim(key, eve), 'ByInvitee');
    await claim(key, bob);
    await refused(claim(key, carla), /unique|primary key/i);
  });

  it('can be withdrawn by a manager until used', async () => {
    const [unused, used] = [makePerson(), makePerson()];
    await invite(ann, unused);
    await invite(ann, used);
    await claim(used, bob);
    await refused(withdraw(bob, unused), 'WithdrawnByManager');
    await withdraw(ann, unused);
    await refused(withdraw(ann, used), /WithdrawnByManager|foreign key/i);
  });
});

describe('activities', () => {
  it('are created by a manager and changed by their creator', async () => {
    await refused(strand.insert('Activity', bob, activity(bob, 'b')), 'CreatorIsManager');
    await refused(strand.insert('Activity', bob, activity(ann, 'b')), 'ByCreator');
    const renamed = { ...activity(ann, 'g'), Name: 'Friday', Revision: 2 };
    await refused(strand.update('Activity', bob, renamed, { Id: 'g' }), 'ByCreator');
    await strand.update('Activity', ann, renamed, { Id: 'g' });
  });

  it('are finished by any member, but no outsider', async () => {
    const event = (by: Person): Row =>
      ({ Id: `e${by.key}`, ActivityId: 'g', Seq: 1, Kind: 'finish', MemberKey: by.key, At: 't' });
    await strand.insert('ActivityEvent', bob, event(bob));
    await refused(strand.insert('ActivityEvent', eve, event(eve)), 'ByMember');
  });

  it('are deleted only once every member has removed them', async () => {
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, 5));
    await strand.insert('Participation', bob, takePart('joe'));
    const remove = (by: Person, removed: number, revision: number): Row =>
      ({ ActivityId: 'g', MemberKey: by.key, Removed: removed, Revision: revision });
    const purge = (): Promise<void> => strand.transaction(async () => {
      for (const table of ['ScoreEntry', 'Participation', 'ActivityRemoval']) {
        await strand.exec(`delete from App.${table} where ActivityId = 'g'`);
      }
      await strand.exec("delete from App.Activity where Id = 'g'");
    });
    await strand.insert('ActivityRemoval', ann, remove(ann, 1, 1));
    await strand.insert('ActivityRemoval', bob, remove(bob, 1, 1));
    await refused(purge(), 'PurgeAgreed');
    // Carla's app has forgotten the strand, so a manager removes Carla.
    await strand.exec('delete from Strand.Member where Key = ?', [carla.key]);
    await strand.update('ActivityRemoval', bob, remove(bob, 0, 2), { MemberKey: bob.key });
    await refused(purge(), 'PurgeAgreed');
    await strand.update('ActivityRemoval', bob, remove(bob, 1, 3), { MemberKey: bob.key });
    await purge();
    expect(await strand.count('Activity')).toBe(0);
    expect(await strand.count('ScoreEntry')).toBe(0);
  });
});

describe('taking part', () => {
  it('is up to the keeper', async () => {
    await refused(strand.insert('Participation', ann, takePart('joe')), 'ByKeeper');
    await strand.insert('Participation', bob, takePart('joe'));
    await refused(strand.update('Participation', ann, takePart('joe', 1, 2), { PlayerId: 'joe' }), 'ByKeeper');
    await strand.update('Participation', bob, takePart('joe', 1, 2), { PlayerId: 'joe' });
    await strand.insert('Participation', ann, takePart(ann.key, 1));
  });
});

describe('scores', () => {
  it('are entered only by the keeper', async () => {
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, 10));
    await strand.insert('ScoreEntry', bob, score('joe', 1, 1, -5));
    await refused(strand.insert('ScoreEntry', bob, score(ann.key, 2, 1, 9)), 'ByKeeper');
    await refused(strand.insert('ScoreEntry', ann, score('joe', 2, 1, 9)), 'ByKeeper');
    const altered = { ...score(ann.key, 2, 1, 9), Signature: signValues(ann, signedFields('ScoreEntry', score(ann.key, 2, 1, 8))) };
    await refused(strand.exec(
      `insert into App.ScoreEntry (${Object.keys(altered).join(', ')}) values (?, ?, ?, ?, ?, ?, ?)`, Object.values(altered),
    ), 'ByKeeper');
  });

  it('keep every version', async () => {
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, 10));
    await refused(strand.insert('ScoreEntry', ann, score(ann.key, 1, 3, 12)), 'NextRevision');
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 2, 12));
    await refused(strand.exec('update App.ScoreEntry set Points = 0'), 'NoUpdate');
    await refused(strand.exec('delete from App.ScoreEntry'), 'PurgeAgreed');
    expect(await strand.count('ScoreEntry')).toBe(2);
  });

  it('can be cleared and entered again, but not start cleared', async () => {
    await refused(strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, null)), /check/i);
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, 10));
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 2, null));
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 3, 11));
  });
});

describe('verification and proof', () => {
  beforeEach(async () => {
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 1, 10));
    await strand.insert('ScoreEntry', bob, score('joe', 1, 1, 7));
  });

  it('comes from a member other than the keeper, for a score that exists', async () => {
    await refused(strand.insert('Verification', ann, vouch(ann, ann.key)), 'NotOwnEntry');
    await refused(strand.insert('Verification', bob, vouch(bob, 'joe')), 'NotOwnEntry');
    await refused(strand.insert('Verification', eve, vouch(eve, ann.key)), 'ByVerifier');
    await refused(strand.insert('Verification', carla, vouch(bob, ann.key)), 'ByVerifier');
    await refused(strand.insert('Verification', bob, vouch(bob, ann.key, 2)), /NotCleared|foreign key/i);
    await strand.insert('Verification', bob, vouch(bob, ann.key));
  });

  it('can be taken back and given again, step by step', async () => {
    await refused(strand.insert('Verification', bob, vouch(bob, ann.key, 1, 1, 0)), /check/i);
    await strand.insert('Verification', bob, vouch(bob, ann.key));
    await refused(strand.insert('Verification', bob, vouch(bob, ann.key, 1, 3, 0)), 'NextStep');
    await refused(strand.insert('Verification', carla, vouch(bob, ann.key, 1, 2, 0)), 'ByVerifier');
    await strand.insert('Verification', bob, vouch(bob, ann.key, 1, 2, 0));
    await strand.insert('Verification', bob, vouch(bob, ann.key, 1, 3, 1));
    await refused(strand.exec('update App.Verification set At = ?', ['later']), 'NoUpdate');
  });

  it("can't be given to a cleared score", async () => {
    await strand.insert('ScoreEntry', ann, score(ann.key, 1, 2, null));
    await refused(strand.insert('Verification', bob, vouch(bob, ann.key, 2)), 'NotCleared');
  });

  it('takes photos from the keeper only', async () => {
    const proof = (id: string): Row =>
      ({ Id: id, ActivityId: 'g', PlayerId: ann.key, Round: 1, Revision: 1, Photo: 'bafyx', At: 't' });
    await strand.insert('Proof', ann, proof('p1'));
    await refused(strand.insert('Proof', bob, proof('p2')), 'ByKeeper');
    await refused(strand.exec('delete from App.Proof'), 'PurgeAgreed');
  });
});

describe('feedback', () => {
  const topic = (id: string, anonymous: number, oneTime: number): Row => ({
    Id: id, ActivityId: 'f', Position: 1, Prompt: '?', Kind: 'yesno', Anonymous: anonymous, OneTime: oneTime,
    Settings: '{}', IsOpen: 1, Revision: 1,
  });
  const answer = (by: Person, id: string, value: number, revision = 1): Row =>
    ({ TopicId: id, AnswerKey: by.key, ActivityId: 'f', Value: value, Comment: null, At: 't', Revision: revision });

  beforeEach(async () => {
    await strand.insert('Activity', ann, activity(ann, 'f', 'feedback'));
    for (const t of [topic('named', 0, 0), topic('anon', 1, 0), topic('once', 0, 1)]) await strand.insert('Topic', ann, t);
  });

  it("takes topics from the activity's creator, and never makes an anonymous one named", async () => {
    await refused(strand.insert('Topic', bob, topic('b', 0, 0)), 'ByCreator');
    await refused(strand.update('Topic', ann, { ...topic('anon', 0, 0), Revision: 2 }, { Id: 'anon' }), 'MeaningFixed');
    await strand.update('Topic', ann, { ...topic('anon', 1, 0), Prompt: 'New?', Revision: 2 }, { Id: 'anon' });
  });

  it('records a name on a named topic, and never on an anonymous one', async () => {
    const throwaway = makePerson();
    await strand.insert('Answer', bob, answer(bob, 'named', 1));
    await refused(strand.insert('Answer', throwaway, answer(throwaway, 'named', 1)), 'KeyFitsTopic');
    await refused(strand.insert('Answer', bob, answer(bob, 'anon', 1)), 'KeyFitsTopic');
    await strand.insert('Answer', throwaway, answer(throwaway, 'anon', 1));
  });

  it('lets only its writer change an answer, and not a one-time one', async () => {
    const throwaway = makePerson();
    const where = (id: string, by: Person): Row => ({ TopicId: id, AnswerKey: by.key });
    await strand.insert('Answer', throwaway, answer(throwaway, 'anon', 1));
    await strand.update('Answer', throwaway, answer(throwaway, 'anon', 0, 2), where('anon', throwaway));
    await refused(strand.update('Answer', ann, answer(throwaway, 'anon', 1, 3), where('anon', throwaway)), 'ByAnswerKey');
    await strand.insert('Answer', bob, answer(bob, 'once', 1));
    await refused(strand.update('Answer', bob, answer(bob, 'once', 0, 2), where('once', bob)), 'OneTimeIsFinal');
  });
});
