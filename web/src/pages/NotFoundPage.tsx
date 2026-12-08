import React from 'react';
import { Link } from 'react-router-dom';
import { Car } from 'lucide-react';
import { Button, Card } from '@royal-cars/ui';
import { useDocumentMeta } from '../lib/seo';

export const NotFoundPage: React.FC = () => {
  useDocumentMeta({
    title: 'Page Not Found | Royal Cars Kolathur',
    description: 'The requested page could not be found on Royal Cars Kolathur.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Page Not Found — Royal Cars Kolathur',
    },
  });

  return (
    <div className="rc-container py-12">
      <Card
        padding="lg"
        className="max-w-lg mx-auto text-center flex flex-col items-center gap-3.5"
      >
        <span
          className="inline-flex h-12 w-12 items-center justify-center rounded-card bg-own-board-bg text-primary"
          aria-hidden="true"
        >
          <Car className="h-6 w-6" />
        </span>
        <h1 className="font-display text-2xl font-extrabold text-on-surface">
          404 — Page Not Found
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-xs leading-relaxed">
          We couldn&apos;t find that page. Browse our verified Kolathur stock or
          return to the Royal Cars homepage.
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
          <Link to="/" className="w-full">
            <Button variant="primary" fullWidth>
              Back to Home
            </Button>
          </Link>
          <Link to="/cars" className="w-full">
            <Button variant="outline" fullWidth>
              Browse Car Stock
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
