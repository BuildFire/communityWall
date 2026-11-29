// members: the people who follow a wall. People join a wall from the app, as themselves, so no operation adds one:
// a new instance has none, and these specs check what the search answers on that, and what it refuses.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const reason = (error) => String((error && error.message) || error);
// How a call was refused: its code (ContractOperationInvokeError.CODES) and its reason; fails the spec when the call succeeds.
const refusal = (promise) => promise.then(() => { fail('expected the call to be refused'); return {}; },
  (error) => ({ code: (error && error.code) || 'unknown', reason: reason(error) }));
// What a refusal is expected to be: its code, and a reason naming the text given.
const refused = (code, text) => ({ code, reason: jasmine.stringContaining(text) });
// One word: the name is matched as a pattern anywhere in a member's name or email.
const uniqueWord = (label) => `Post${label}${contract.host}${Date.now()}`;

contract.describe('searchMembers', () => {
  it("shows the main wall's members, a page at a time, with how many there are", async () => {
    const result = await call('searchMembers', {});
    expect(result).toEqual(jasmine.objectContaining({
      members: jasmine.any(Array), total: jasmine.any(Number), page: 0, hasMore: jasmine.any(Boolean),
    }));
    expect(result.members.length).toBeLessThanOrEqual(50);
    expect(result.total).toBeGreaterThanOrEqual(result.members.length);
  });

  it('narrows to a wall and a name, on the page asked for', async () => {
    expect(await call('searchMembers', { wallId: uniqueWord('wall'), name: uniqueWord('name'), page: 0, pageSize: 20 }))
      .toEqual({ members: [], total: 0, page: 0, hasMore: false });
  });

  it('finds no member whose name has a text nobody has', async () => {
    expect(await call('searchMembers', { name: uniqueWord('nobody') })).toEqual(jasmine.objectContaining({ members: [], total: 0 }));
  });

  it('shows the page asked for', async () => {
    expect(await call('searchMembers', { wallId: uniqueWord('paged'), page: 2, pageSize: 10 })).toEqual({ members: [], total: 0, page: 2, hasMore: false });
  });

  describe('refuses', () => {
    it('a wall id that is not text', async () => {
      expect(await refusal(call('searchMembers', { wallId: 5 }))).toEqual(refused('validation', 'wallId'));
    });

    it('a name that is not text', async () => {
      expect(await refusal(call('searchMembers', { name: 5 }))).toEqual(refused('validation', 'name'));
    });

    it('a page before the first', async () => {
      expect(await refusal(call('searchMembers', { page: -1 }))).toEqual(refused('validation', 'page'));
    });

    it('pages of no members', async () => {
      expect(await refusal(call('searchMembers', { pageSize: 0 }))).toEqual(refused('validation', 'pageSize'));
    });

    it('pages of more than 50 members', async () => {
      expect(await refusal(call('searchMembers', { pageSize: 51 }))).toEqual(refused('validation', 'pageSize'));
    });
  });
});
