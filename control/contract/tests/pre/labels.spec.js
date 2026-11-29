// labels: the wording of the app's labels and messages, from the Languages tab, one record per instance.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
// Every label the Languages tab lists, in its order.
const LABEL_KEYS = [
  'leaveGroup', 'joinGroup', 'specificChat', 'messageDeleted', 'followPost', 'unfollowPost', 'deleteComment', 'reportComment',
  'postDeleteSuccess', 'blockedUser', 'members', 'membersBlankState', 'membersNoResults', 'cancelPost', 'confirmPost', 'writePost',
  'unblockUserTitleConfirmation', 'unblockUserBodyConfirmation', 'unblockUserConfirmBtn', 'unblockUserCancelBtn',
  'blockUserTitleConfirmation', 'blockUserBodyConfirmation', 'blockUserConfirmBtn', 'blockUserCancelBtn', 'moreOptions', 'reportPost',
  'blockUser', 'deletePost', 'reportPostSuccess', 'reportPostFail', 'blockUserSuccess', 'unblockUserSuccess', 'reportComemntSuccess',
  'reportCommentFail', 'reportPostAlreadyReported', 'reportPostUserBanned', 'personalNotificationMessageTitle',
  'personalNotificationMessageBody', 'personalInAppMessageBody', 'publicNotificationMessageTitle', 'publicNotificationMessageBody',
  'publicInAppMessageBody', 'commentNotificationMessageTitle', 'commentNotificationMessageBody', 'commentInAppMessageBody',
  'postLikeNotificationTitle', 'postLikeNotificationMessageBody', 'postLikeInAppMessageBody', 'commentLikeNotificationTitle',
  'commentLikeNotificationMessageBody', 'commentLikeInAppMessageBody', 'someone', 'you', 'unblockBtn', 'blockedUsers', 'noBlockedUsers',
];
const holdingLabel = (key, value) => jasmine.objectContaining({
  labels: jasmine.arrayContaining([jasmine.objectContaining({ key, value })]),
});

contract.describe('getLabels', () => {
  it('shows the labels', async () => {
    expect(await call('getLabels', {})).toEqual(jasmine.objectContaining({
      labels: jasmine.arrayContaining([jasmine.objectContaining({ key: 'joinGroup', defaultValue: 'Join Group' })]),
    }));
  });
});

contract.describe('updateLabels', () => {
  it('changes one label', async () => {
    expect(await call('updateLabels', { joinGroup: 'Pre join' })).toEqual(holdingLabel('joinGroup', 'Pre join'));
  });

  it('changes every label', async () => {
    // Fixed texts, short enough for every label's limit (the shortest takes 9 characters).
    const texts = Object.fromEntries(LABEL_KEYS.map((key, index) => [key, `Pre ${index}`]));
    expect(await call('updateLabels', texts)).toEqual(holdingLabel('noBlockedUsers', `Pre ${LABEL_KEYS.length - 1}`));
  });
});
