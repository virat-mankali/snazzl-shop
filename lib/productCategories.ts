import { makeFunctionReference } from 'convex/server';

type ProductOptions = {
  categories: { label: string; sections: { title: string; items: string[] }[] }[];
  fits: string[];
};

// The product editor and inventory filters subscribe to the same live options.
export const productOptions = makeFunctionReference<'query', Record<string, never>, ProductOptions>(
  'catalogue:productOptions',
);
