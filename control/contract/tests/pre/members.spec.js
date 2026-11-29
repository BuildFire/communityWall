// members: the people who follow a wall. People join from the app, as themselves, so no operation adds one.
const call = (operation, parameters) => new Promise((resolve, reject) =>
  contract.invoke(operation, parameters, (error, result) => (error ? reject(error) : resolve(result))));
const aPage = (page) => jasmine.objectContaining({ members: jasmine.any(Array), total: jasmine.any(Number), page, hasMore: jasmine.any(Boolean) });

contract.describe('searchMembers', () => {
  it("shows the main wall's members", async () => {
    expect(await call('searchMembers', {})).toEqual(aPage(0));
  });

  it("shows a wall's members with a name, a page at a time", async () => {
    expect(await call('searchMembers', { wallId: `Pre wall (${contract.host})`, name: 'Pre', page: 0, pageSize: 20 })).toEqual(aPage(0));
  });
});
