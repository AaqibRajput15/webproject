"use client"

import { useState, useMemo, useEffect } from 'react'
import { 
  Rss,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FeedView } from './feed-view'
import { UserSwitcher } from './user-switcher'

interface ComprehensiveFeedProps {
  defaultTab?: 'feed'
}

export function ComprehensiveFeed({ defaultTab = 'feed' }: ComprehensiveFeedProps) {
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null
  
  return (
    <div className="space-y-6">
      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <TabsList className="grid w-full grid-cols-1 sm:w-auto sm:flex h-auto p-1">
            <TabsTrigger value="feed" className="gap-2 px-4 py-2">
              <Rss className="h-4 w-4" />
              <span className="hidden sm:inline">Feed</span>
            </TabsTrigger>
          </TabsList>
          
          <div className="flex items-center gap-2">
            <UserSwitcher variant="compact" />
          </div>
        </div>

        {/* Feed Tab */}
        <TabsContent value="feed" className="mt-0">
          <FeedView />
        </TabsContent>
      </Tabs>
    </div>
  )
}
