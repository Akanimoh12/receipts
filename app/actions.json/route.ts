import { ACTIONS_CORS_HEADERS, ActionsJson } from '@solana/actions';

// Tells Blink clients (Phantom, Backpack, dial.to) that /r/<address> links have an Action.
export const GET = async () => {
  const payload: ActionsJson = {
    rules: [
      { pathPattern: '/r/*', apiPath: '/api/actions/receipt/*' },
      { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
    ],
  };
  return Response.json(payload, { headers: ACTIONS_CORS_HEADERS });
};

export const OPTIONS = GET;
