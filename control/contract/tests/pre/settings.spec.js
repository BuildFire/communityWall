// settings: how the wall works and the message pinned at its top, one record per instance, set in the control panel.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const SETTINGS = {
  allowAutoSubscribe: jasmine.any(Boolean),
  disableFollowLeaveGroup: jasmine.any(Boolean),
  showMembers: jasmine.any(Boolean),
  allowCommunityFeedFollow: jasmine.any(Boolean),
  chatFeature: jasmine.any(String),
};

contract.describe('getSettings', () => {
  it('shows the settings', async () => {
    expect(await call('getSettings', {})).toEqual(jasmine.objectContaining(SETTINGS));
  });
});

contract.describe('updateSettings', () => {
  it('changes one setting', async () => {
    expect(await call('updateSettings', { showMembers: false })).toEqual(jasmine.objectContaining({ showMembers: false }));
  });

  it('changes every setting', async () => {
    const chatFeatureAction = { title: 'Pre chat', action: 'linkToWeb', url: 'https://example.com/pre-chat' };
    const actionItem = { title: 'Pre button', action: 'linkToWeb', url: 'https://example.com/pre-button' };
    expect(await call('updateSettings', {
      allowAutoSubscribe: false,
      disableFollowLeaveGroup: true,
      showMembers: true,
      allowCommunityFeedFollow: true,
      chatFeature: 'actionItem',
      chatFeatureAction: [chatFeatureAction],
      actionItem: [actionItem],
      pinnedPost: '<p>Pre pinned message</p>',
    })).toEqual(jasmine.objectContaining({
      allowAutoSubscribe: false,
      disableFollowLeaveGroup: true,
      showMembers: true,
      allowCommunityFeedFollow: true,
      chatFeature: 'actionItem',
      chatFeatureAction: jasmine.objectContaining(chatFeatureAction),
      actionItem: jasmine.objectContaining(actionItem),
      pinnedPost: '<p>Pre pinned message</p>',
    }));
  });
});
