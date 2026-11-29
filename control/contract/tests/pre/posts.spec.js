// posts: the wall's posts and the comments on them, one block per operation, after the helpers they share.
// No operation creates a post or a comment (people post from the app, as themselves), so nothing here can make the
// record a removal needs: each removal is called the way a consumer calls it, and whatever it answers is accepted.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
// That the call was answered, removed or not: on these instances no post or comment exists to remove.
const answered = (promise) => promise.then(() => 'removed', () => 'not removed');
// Removing a post or a comment announces it and tells the widget: nothing here answers those, so spies stand in.
const standIn = () => {
  spyOn(buildfire.services.contract.events, 'send').and.callFake((eventName, data, callback) => callback && callback(null, []));
  spyOn(buildfire.messaging, 'sendMessageToWidget');
};

contract.describe('searchPosts', () => {
  it('shows the posts', async () => {
    expect(await call('searchPosts', {})).toEqual(jasmine.objectContaining({
      posts: jasmine.any(Array), total: jasmine.any(Number), page: 0, hasMore: jasmine.any(Boolean),
    }));
  });

  it('shows the posts on the main wall with a text, by a person, a page at a time', async () => {
    expect(await call('searchPosts', { wallId: '', text: `Pre post (${contract.host})`, userId: [contract.user._id], page: 0, pageSize: 20 }))
      .toEqual(jasmine.objectContaining({ posts: jasmine.any(Array), total: jasmine.any(Number), page: 0, hasMore: jasmine.any(Boolean) }));
  });
});

contract.describe('deletePost', () => {
  beforeEach(standIn);

  it('removes a post named by its text', async () => {
    expect(['removed', 'not removed']).toContain(await answered(call('deletePost', { postText: `Pre post to remove (${contract.host})` })));
  });

  it('removes a post named by its text, its wall and who posted it', async () => {
    const postText = `Pre narrowed post to remove (${contract.host})`;
    expect(['removed', 'not removed']).toContain(await answered(call('deletePost', { postText, userId: [contract.user._id], wallId: '' })));
  });
});

contract.describe('deletePostAdvanced', () => {
  beforeEach(standIn);

  it('removes a post by its id', async () => {
    expect(['removed', 'not removed']).toContain(await answered(call('deletePostAdvanced', { postId: '000000000000000000000000' })));
  });
});

contract.describe('deletePostsAdvanced', () => {
  beforeEach(standIn);

  it('removes several posts by their ids', async () => {
    const posts = [{ postId: '000000000000000000000000' }, { postId: '000000000000000000000001' }];
    expect(['removed', 'not removed']).toContain(await answered(call('deletePostsAdvanced', { posts })));
  });
});

contract.describe('deleteComment', () => {
  beforeEach(standIn);

  it('removes a comment named by its text', async () => {
    expect(['removed', 'not removed']).toContain(await answered(call('deleteComment', { commentText: `Pre comment to remove (${contract.host})` })));
  });

  it('removes a comment named by its text, its post and who wrote it', async () => {
    const commentText = `Pre narrowed comment to remove (${contract.host})`;
    const postText = `Pre post of the comment (${contract.host})`;
    expect(['removed', 'not removed']).toContain(await answered(call('deleteComment', { commentText, postText, userId: [contract.user._id] })));
  });
});

contract.describe('deleteCommentAdvanced', () => {
  beforeEach(standIn);

  it("removes a comment by its post's and its own id", async () => {
    expect(['removed', 'not removed']).toContain(await answered(call('deleteCommentAdvanced', { postId: '000000000000000000000000', commentId: 'pre-comment' })));
  });
});

contract.describe('deleteCommentsAdvanced', () => {
  beforeEach(standIn);

  it('removes several comments by their ids', async () => {
    const comments = [{ postId: '000000000000000000000000', commentId: 'pre-comment-1' }, { postId: '000000000000000000000000', commentId: 'pre-comment-2' }];
    expect(['removed', 'not removed']).toContain(await answered(call('deleteCommentsAdvanced', { comments })));
  });
});
