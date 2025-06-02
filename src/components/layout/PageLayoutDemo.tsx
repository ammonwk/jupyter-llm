import React from 'react';
import { PageLayout, PageContent } from './PageLayout';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Settings, Download, Share, FileText, FolderOpen } from 'lucide-react';

/**
 * Demo component showcasing different PageLayout configurations
 * This file demonstrates all the possible ways to use the PageLayout component
 */
export const PageLayoutDemo: React.FC = () => {
  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold p-4">PageLayout Component Examples</h2>

      {/* Example 1: Basic layout with title and actions */}
      <div className="border-2 border-dashed border-gray-300">
        <PageLayout
          header={{
            title: 'Dashboard',
            subtitle: 'Welcome back to your workspace',
            actions: (
              <>
                <Button variant="secondary" size="sm">Export</Button>
                <Button variant="primary" size="sm">New Item</Button>
              </>
            )
          }}
          maxWidth="7xl"
          padding="md"
        >
          <PageContent card className="p-6">
            <h3 className="text-lg font-semibold mb-4">Basic Layout Example</h3>
            <p className="text-gray-600">
              This example shows a basic page layout with a title, subtitle, and action buttons.
            </p>
          </PageContent>
        </PageLayout>
      </div>

      {/* Example 2: Layout with breadcrumbs */}
      <div className="border-2 border-dashed border-gray-300">
        <PageLayout
          header={{
            title: 'Notebook Details',
            actions: (
              <IconButton title="Settings">
                <Settings className="h-4 w-4" />
              </IconButton>
            )
          }}
          breadcrumbs={[
            { label: 'Notebooks', href: '/notebooks' },
            { label: 'My Projects', href: '/notebooks/projects' },
            { label: 'Data Analysis', href: '/notebooks/projects/data-analysis' },
            { label: 'Q4 Report' }
          ]}
          maxWidth="2xl"
        >
          <PageContent card className="p-6">
            <h3 className="text-lg font-semibold mb-4">Layout with Breadcrumbs</h3>
            <p className="text-gray-600">
              Breadcrumbs help users understand their location in the app hierarchy.
            </p>
          </PageContent>
        </PageLayout>
      </div>

      {/* Example 3: Layout with sidebar */}
      <div className="border-2 border-dashed border-gray-300">
        <PageLayout
          variant="with-sidebar"
          header={{
            title: 'Analytics',
            actions: (
              <Button variant="secondary" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export Report
              </Button>
            )
          }}
          sidebar={{
            content: (
              <div className="w-64 bg-white border-r border-gray-200 p-4">
                <h4 className="font-semibold mb-4">Filters</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date Range
                    </label>
                    <select className="w-full p-2 border border-gray-300 rounded">
                      <option>Last 7 days</option>
                      <option>Last 30 days</option>
                      <option>Last 90 days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <select className="w-full p-2 border border-gray-300 rounded">
                      <option>All Categories</option>
                      <option>Performance</option>
                      <option>Usage</option>
                    </select>
                  </div>
                </div>
              </div>
            ),
            side: 'left'
          }}
          backgroundColor="gray"
        >
          <div className="p-6">
            <PageContent card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Layout with Sidebar</h3>
              <p className="text-gray-600">
                This layout includes a sidebar for filters or navigation. The sidebar can be positioned on either side.
              </p>
            </PageContent>
          </div>
        </PageLayout>
      </div>

      {/* Example 4: Full-width layout */}
      <div className="border-2 border-dashed border-gray-300">
        <PageLayout
          variant="full-width"
          header={{
            title: 'Full Width Layout',
            actions: (
              <>
                <IconButton title="Share">
                  <Share className="h-4 w-4" />
                </IconButton>
                <IconButton title="More options">
                  <Settings className="h-4 w-4" />
                </IconButton>
              </>
            )
          }}
          backgroundColor="white"
          padding="none"
        >
          <div className="p-8 bg-gray-50">
            <div className="max-w-4xl mx-auto">
              <h3 className="text-lg font-semibold mb-4">Full Width Layout</h3>
              <p className="text-gray-600">
                This layout spans the full width of the viewport, useful for data tables or visualizations.
              </p>
            </div>
          </div>
        </PageLayout>
      </div>

      {/* Example 5: Custom left content in header */}
      <div className="border-2 border-dashed border-gray-300">
        <PageLayout
          header={{
            leftContent: (
              <div className="flex items-center gap-4">
                <IconButton variant="ghost" title="Back">
                  <FolderOpen className="h-4 w-4" />
                </IconButton>
                <div>
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    <h1 className="text-xl font-semibold">Project Documentation</h1>
                  </div>
                  <p className="text-sm text-gray-600">Last updated 2 hours ago</p>
                </div>
              </div>
            ),
            actions: (
              <Button variant="primary" size="sm">
                Edit Document
              </Button>
            )
          }}
          maxWidth="lg"
        >
          <PageContent card className="p-6">
            <h3 className="text-lg font-semibold mb-4">Custom Header Content</h3>
            <p className="text-gray-600">
              The header can contain completely custom left content while maintaining consistent layout.
            </p>
          </PageContent>
        </PageLayout>
      </div>
    </div>
  );
};