// labels: the wording of the app's labels and messages, from the Languages tab, one record per instance.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const reason = (error) => String((error && error.message) || error);
// How a call was refused: its code (ContractOperationInvokeError.CODES) and its reason; fails the spec when the call succeeds.
const refusal = (promise) => promise.then(() => { fail('expected the call to be refused'); return {}; },
  (error) => ({ code: (error && error.code) || 'unknown', reason: reason(error) }));
// What a refusal is expected to be: its code, and a reason naming the text given.
const refused = (code, text) => ({ code, reason: jasmine.stringContaining(text) });
// Short enough for every label's limit (the shortest takes 9 characters, most 30): a letter for the host and the time.
const unique = () => `${contract.host[0]}${Date.now()}`;
// Every label the Languages tab lists, in its order, with its original text.
const LABELS = [
  ['leaveGroup', 'Leave Group'], ['joinGroup', 'Join Group'], ['specificChat', 'Direct message is only set for specific users!'],
  ['messageDeleted', 'This message has been deleted.'], ['followPost', 'Follow Post'], ['unfollowPost', 'Unfollow Post'],
  ['deleteComment', 'Delete Comment'], ['reportComment', 'Report Comment'], ['postDeleteSuccess', 'Post successfully deleted'],
  ['blockedUser', 'Blocked User'], ['members', 'Members'], ['membersBlankState', 'There are no other members except you.'],
  ['membersNoResults', 'No results found.'], ['cancelPost', 'Cancel'], ['confirmPost', 'Post'], ['writePost', 'Write a post'],
  ['unblockUserTitleConfirmation', 'Unblock'],
  ['unblockUserBodyConfirmation', "Both of you will again be able to see each other's posts and send messages. The user won’t be notified that you unblocked them."],
  ['unblockUserConfirmBtn', 'Unblock'], ['unblockUserCancelBtn', 'Cancel'], ['blockUserTitleConfirmation', 'Block'],
  ['blockUserBodyConfirmation', "Both of you won't be able to see each other's posts and send messages. The user won’t be notified that you blocked them."],
  ['blockUserConfirmBtn', 'Block'], ['blockUserCancelBtn', 'Cancel'], ['moreOptions', 'More Options'], ['reportPost', 'Report Post'],
  ['blockUser', 'Block User'], ['deletePost', 'Delete Post'], ['reportPostSuccess', 'Report submitted and pending admin review.'],
  ['reportPostFail', 'This post is already reported.'], ['blockUserSuccess', 'has been blocked'], ['unblockUserSuccess', 'has been unblocked'],
  ['reportComemntSuccess', 'Report submitted and pending admin review.'], ['reportCommentFail', 'This comment is already reported.'],
  ['reportPostAlreadyReported', 'This post has already been reported.'], ['reportPostUserBanned', 'Owner of this post is already banned.'],
  ['personalNotificationMessageTitle', 'New Private Message'],
  ['personalNotificationMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} sent you a private message."],
  ['personalInAppMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} sent you a private message."],
  ['publicNotificationMessageTitle', 'New Post'],
  ['publicNotificationMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} added a new post on ${context.plugin.title}"],
  ['publicInAppMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} added a new post on ${context.plugin.title}"],
  ['commentNotificationMessageTitle', 'New Comment'],
  ['commentNotificationMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} commented on a post on ${context.plugin.title}"],
  ['commentInAppMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} commented on a post on ${context.plugin.title}"],
  ['postLikeNotificationTitle', 'Post Like'],
  ['postLikeNotificationMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} liked your post."],
  ['postLikeInAppMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} liked your post."],
  ['commentLikeNotificationTitle', 'Comment Like'],
  ['commentLikeNotificationMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} liked your comment."],
  ['commentLikeInAppMessageBody', "${context.appUser?context.appUser.displayName:'Someone'} liked your comment."],
  ['someone', 'Someone'], ['you', '(You)'], ['unblockBtn', 'Unblock'], ['blockedUsers', 'Blocked Users'], ['noBlockedUsers', 'No blocked users.'],
];
// One label as the contract's reads show it.
const labelOf = (result, key) => result.labels.find((label) => label.key === key);
const labelNow = async (key) => labelOf(await call('getLabels', {}), key);

// controlBackground only: this block runs in the control frame.
contract.describe('getLabels', () => {
  it('shows every label, in the order the Languages tab lists them, with its original text', async () => {
    const { labels } = await call('getLabels', {});
    expect(labels.map((label) => label.key)).toEqual(LABELS.map(([key]) => key));
    labels.forEach((label, index) => {
      expect(label).toEqual(jasmine.objectContaining({
        key: LABELS[index][0], section: jasmine.any(String), title: jasmine.any(String), defaultValue: LABELS[index][1],
      }));
      expect(label.value === null || typeof label.value === 'string').toBe(true);
    });
  });

  it('changes nothing', async () => {
    const before = await call('getLabels', {});
    expect(await call('getLabels', {})).toEqual(before);
  });

  it('shows the text last saved for a label', async () => {
    const text = unique();
    await call('updateLabels', { followPost: text });
    expect(await labelNow('followPost')).toEqual(jasmine.objectContaining({ value: text, defaultValue: 'Follow Post' }));
  });
});

// controlBackground only.
contract.describe('updateLabels', () => {
  it('changes a label, and returns every label as it now stands', async () => {
    const text = unique();
    const result = await call('updateLabels', { joinGroup: text });
    expect(result.labels.length).toBe(LABELS.length);
    expect(labelOf(result, 'joinGroup')).toEqual(jasmine.objectContaining({ key: 'joinGroup', value: text, defaultValue: 'Join Group' }));
    expect((await labelNow('joinGroup')).value).toBe(text);
  });

  it('changes every label it is given', async () => {
    const stamp = unique();
    // the shortest label takes 9 characters, so each text is its position and the time's last digits
    const texts = LABELS.map(([key], index) => [key, `${index}-${stamp.slice(-6)}`]);
    const result = await call('updateLabels', Object.fromEntries(texts));
    texts.forEach(([key, text]) => expect(labelOf(result, key).value).toBe(text));
    const now = await call('getLabels', {});
    texts.forEach(([key, text]) => expect(labelOf(now, key).value).toBe(text));
  });

  it('keeps every label it is not given', async () => {
    const kept = unique();
    await call('updateLabels', { leaveGroup: kept });
    await call('updateLabels', { joinGroup: unique() });
    expect((await labelNow('leaveGroup')).value).toBe(kept);
  });

  it('goes back to the original text with nothing, and with an empty text', async () => {
    await call('updateLabels', { members: unique() });
    await call('updateLabels', { members: null });
    expect(await labelNow('members')).toEqual(jasmine.objectContaining({ value: null, defaultValue: 'Members' }));
    await call('updateLabels', { members: unique() });
    await call('updateLabels', { members: '' });
    expect((await labelNow('members')).value).toBe('');
  });

  it('takes a text exactly as long as its label allows', async () => {
    await call('updateLabels', { cancelPost: '123456789' });
    expect((await labelNow('cancelPost')).value).toBe('123456789');
  });

  describe('refuses, and changes nothing', () => {
    let before;
    beforeEach(async () => {
      await call('updateLabels', { cancelPost: 'Before', joinGroup: unique() });
      before = await call('getLabels', {});
    });
    afterEach(async () => {
      expect(await call('getLabels', {})).toEqual(before);
    });

    it('a call with no label in it', async () => {
      expect((await refusal(call('updateLabels', {}))).code).toBe('validation');
    });

    it('a text longer than its label allows', async () => {
      expect(await refusal(call('updateLabels', { cancelPost: '1234567890' }))).toEqual(refused('validation', 'cancelPost'));
    });

    it('a text that is not text', async () => {
      expect(await refusal(call('updateLabels', { joinGroup: 5 }))).toEqual(refused('validation', 'joinGroup'));
    });

    it('a good label beside a bad one', async () => {
      expect(await refusal(call('updateLabels', { leaveGroup: unique(), you: 'Far more than fifteen' }))).toEqual(refused('validation', 'you'));
    });
  });
});
