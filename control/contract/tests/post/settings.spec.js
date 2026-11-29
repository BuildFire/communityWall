// settings: how the wall works and the message pinned at its top, one record per instance, set in the control panel.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const reason = (error) => String((error && error.message) || error);
// How a call was refused: its code (ContractOperationInvokeError.CODES) and its reason; fails the spec when the call succeeds.
const refusal = (promise) => promise.then(() => { fail('expected the call to be refused'); return {}; },
  (error) => ({ code: (error && error.code) || 'unknown', reason: reason(error) }));
// What a refusal is expected to be: its code, and a reason naming the text given.
const refused = (code, text) => ({ code, reason: jasmine.stringContaining(text) });
const unique = (label) => `Post ${label} (${contract.host}) ${Date.now()}`;
const anAction = (label) => ({ title: unique(label), action: 'linkToWeb', url: 'https://example.com/wall' });
// Every setting the contract shows, each of its declared type: the record is shared by every control spec, so a read
// that follows no write of its own checks only this.
const settingsShape = (settings) => {
  ['allowAutoSubscribe', 'disableFollowLeaveGroup', 'showMembers', 'allowCommunityFeedFollow'].forEach((name) => {
    expect(typeof settings[name]).toBe('boolean');
  });
  expect(['default', 'actionItem']).toContain(settings.chatFeature);
  ['chatFeatureAction', 'actionItem'].forEach((name) => {
    expect(settings[name] === null || typeof settings[name] === 'object').toBe(true);
  });
  expect(settings.pinnedPost === null || typeof settings.pinnedPost === 'string').toBe(true);
};

// controlBackground only: this block runs in the control frame.
contract.describe('getSettings', () => {
  it('shows every setting, the defaults filling in what was never saved', async () => {
    settingsShape(await call('getSettings', {}));
  });

  it('changes nothing', async () => {
    const before = await call('getSettings', {});
    expect(await call('getSettings', {})).toEqual(before);
  });

  it('shows what was last saved', async () => {
    const pinnedPost = `<p>${unique('pinned')}</p>`;
    await call('updateSettings', { pinnedPost, showMembers: false });
    expect(await call('getSettings', {})).toEqual(jasmine.objectContaining({ pinnedPost, showMembers: false }));
  });
});

// controlBackground only.
contract.describe('updateSettings', () => {
  it('changes a setting, and returns the settings as they now stand', async () => {
    const result = await call('updateSettings', { showMembers: false });
    expect(result.showMembers).toBe(false);
    settingsShape(result);
    expect((await call('getSettings', {})).showMembers).toBe(false);
  });

  it('changes every setting it is given', async () => {
    const chatFeatureAction = anAction('chat');
    const actionItem = anAction('button');
    const pinnedPost = `<p>${unique('everything')}</p>`;
    const expected = {
      allowAutoSubscribe: false,
      disableFollowLeaveGroup: true,
      showMembers: false,
      allowCommunityFeedFollow: true,
      chatFeature: 'actionItem',
      chatFeatureAction,
      actionItem,
      pinnedPost,
    };
    const given = { ...expected, chatFeatureAction: [chatFeatureAction], actionItem: [actionItem] };
    expect(await call('updateSettings', given)).toEqual(jasmine.objectContaining(expected));
    expect(await call('getSettings', {})).toEqual(jasmine.objectContaining(expected));
  });

  it('keeps every setting it is not given', async () => {
    const pinnedPost = `<p>${unique('kept')}</p>`;
    await call('updateSettings', { allowAutoSubscribe: false, pinnedPost });
    await call('updateSettings', { showMembers: true });
    expect(await call('getSettings', {})).toEqual(jasmine.objectContaining({ allowAutoSubscribe: false, pinnedPost, showMembers: true }));
  });

  it('still takes an action item given on its own rather than in a list', async () => {
    const actionItem = anAction('single');
    expect((await call('updateSettings', { actionItem })).actionItem).toEqual(actionItem);
    expect((await call('getSettings', {})).actionItem).toEqual(actionItem);
  });

  it('replaces the action item with the one given', async () => {
    await call('updateSettings', { actionItem: [anAction('first')] });
    const second = anAction('second');
    await call('updateSettings', { actionItem: [second] });
    expect((await call('getSettings', {})).actionItem).toEqual(second);
  });

  it('keeps the plugin\'s own chat when the action item is chosen without one', async () => {
    await call('updateSettings', { chatFeature: 'default', chatFeatureAction: null });
    expect((await call('updateSettings', { chatFeature: 'actionItem' })).chatFeature).toBe('default');
    expect((await call('getSettings', {})).chatFeature).toBe('default');
  });

  describe('clears', () => {
    it('the action items with nothing', async () => {
      await call('updateSettings', { actionItem: [anAction('to clear')], chatFeatureAction: [anAction('chat to clear')] });
      await call('updateSettings', { actionItem: null, chatFeatureAction: null });
      expect(await call('getSettings', {})).toEqual(jasmine.objectContaining({ actionItem: null, chatFeatureAction: null }));
    });

    it('the action items with an empty list', async () => {
      await call('updateSettings', { actionItem: [anAction('to empty')], chatFeatureAction: [anAction('chat to empty')] });
      await call('updateSettings', { actionItem: [], chatFeatureAction: [] });
      expect(await call('getSettings', {})).toEqual(jasmine.objectContaining({ actionItem: null, chatFeatureAction: null }));
    });

    it('the pinned post with nothing, and with an empty text', async () => {
      await call('updateSettings', { pinnedPost: `<p>${unique('to clear')}</p>` });
      await call('updateSettings', { pinnedPost: null });
      expect((await call('getSettings', {})).pinnedPost).toBeNull();
      await call('updateSettings', { pinnedPost: `<p>${unique('to empty')}</p>` });
      await call('updateSettings', { pinnedPost: '' });
      expect((await call('getSettings', {})).pinnedPost).toBe('');
    });
  });

  describe('refuses, and changes nothing', () => {
    let before;
    beforeEach(async () => {
      await call('updateSettings', { showMembers: true, pinnedPost: `<p>${unique('before')}</p>`, actionItem: [anAction('before')] });
      before = await call('getSettings', {});
    });
    afterEach(async () => {
      expect(await call('getSettings', {})).toEqual(before);
    });

    it('a call with no setting in it', async () => {
      expect((await refusal(call('updateSettings', {}))).code).toBe('validation');
    });

    it('a toggle that is not true or false', async () => {
      expect(await refusal(call('updateSettings', { showMembers: 'yes' }))).toEqual(refused('validation', 'showMembers'));
    });

    it('a chat feature it does not offer', async () => {
      expect(await refusal(call('updateSettings', { chatFeature: 'phone' }))).toEqual(refused('validation', 'chatFeature'));
    });

    it('more than one action item', async () => {
      expect(await refusal(call('updateSettings', { actionItem: [anAction('one'), anAction('two')] }))).toEqual(refused('validation', 'actionItem'));
    });

    it('an action item that is not one', async () => {
      expect(await refusal(call('updateSettings', { actionItem: ['https://example.com'] }))).toEqual(refused('validation', 'actionItem'));
    });

    it('a chat action item of no kind', async () => {
      expect(await refusal(call('updateSettings', { chatFeatureAction: [{ title: 'Chat' }] }))).toEqual(refused('validation', 'chatFeatureAction'));
    });

    it('a pinned post that is not text', async () => {
      expect(await refusal(call('updateSettings', { pinnedPost: 5 }))).toEqual(refused('validation', 'pinnedPost'));
    });

    it('a good setting beside a bad one', async () => {
      expect(await refusal(call('updateSettings', { showMembers: false, allowAutoSubscribe: 'no' }))).toEqual(refused('validation', 'allowAutoSubscribe'));
    });
  });
});
