// Type fixture checked against the installed archive (see scripts/check-package.mjs):
// stores created inline in createFederation() keep their types.
import { createFederation, createStore } from '@oxog/state';

const federation = createFederation({
  user: createStore({ name: 'John' }),
  cart: createStore(
    { items: [] as string[] },
    { add: (state, item: string) => ({ items: [...state.items, item] }) }
  ),
});
const state = federation.getState();
const name: string = state.user.name;
const items: string[] = state.cart.items;
federation.getStore('cart').add('x');
// @ts-expect-error unknown member
void state.user.nope;
export { name, items };
