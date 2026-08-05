'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api'; // user's axios instance
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Trash2, MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/use-auth-store'; // Correct request import path

interface CommentsSectionProps {
  resourceId: string;
  resourceType: 'projectId' | 'shootId' | 'maintenanceLogId'; // Map to API query params
  compact?: boolean;
}

export function CommentsSection({ resourceId, resourceType, compact = false }: CommentsSectionProps) {
  const [content, setContent] = useState('');
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const queryKey = ['comments', resourceType, resourceId];

  // Fetch API
  const { data: comments, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await api.get(`/comments?${resourceType}=${resourceId}`);
      return res.data;
    },
  });

  // Create Mutation
  const { mutate: addComment, isPending } = useMutation({
    mutationFn: async () => {
      await api.post('/comments', {
        content,
        [resourceType]: resourceId,
      });
    },
    onSuccess: () => {
      setContent('');
      queryClient.invalidateQueries({ queryKey });
    },
    onError: () => toast.error('Failed to post comment'),
  });

  // Delete Mutation
  const { mutate: deleteComment } = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/comments/${id}`);
    },
    onSuccess: () => {
      toast.success('Comment deleted');
      queryClient.invalidateQueries({ queryKey });
    },
    onError: () => toast.error('Failed to delete comment'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    addComment();
  };

  if (isLoading) return <div className="text-xs text-muted-foreground p-2">Loading discussion...</div>;

  return (
    <div className="flex flex-col h-full bg-card rounded-lg border shadow-sm overflow-hidden">
      {!compact && (
        <div className="p-3 border-b bg-muted/5 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            <h4 className="font-semibold text-sm">Discussion</h4>
            <span className="text-xs text-muted-foreground ml-auto">{comments?.length || 0}</span>
        </div>
      )}

      <ScrollArea className={`${compact ? 'h-[200px]' : 'h-[300px] flex-1'} p-4`}>
        {comments?.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground py-8 opacity-50">
                <MessageSquare className="h-8 w-8 mb-2" />
                <p className="text-xs">No comments yet.</p>
            </div>
        ) : (
            <div className="space-y-4">
            {comments?.map((comment: any) => (
                <div key={comment.id} className="flex gap-3 group">
                <Avatar className="h-8 w-8 mt-0.5">
                    <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.author.email}`} />
                    <AvatarFallback>{comment.author.firstName?.[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{comment.author.firstName} {comment.author.lastName}</span>
                            <span className="text-[10px] text-muted-foreground">
                                {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                            </span>
                        </div>
                        {user?.id === comment.authorId && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/10"
                                onClick={() => deleteComment(comment.id)}
                            >
                                <Trash2 className="h-3 w-3" />
                            </Button>
                        )}
                    </div>
                    <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed bg-muted/30 p-2 rounded-md rounded-tl-none">
                        {comment.content}
                    </p>
                </div>
                </div>
            ))}
            </div>
        )}
      </ScrollArea>

      <div className="p-3 border-t bg-muted/5">
        <form onSubmit={handleSubmit} className="relative">
          <Textarea
            placeholder="Write a comment..."
            className="min-h-[40px] pr-12 resize-none py-3"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                }
            }}
          />
          <Button 
            type="submit" 
            size="icon" 
            className="absolute right-1 top-1 h-8 w-8" 
            disabled={isPending || !content.trim()}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
        <p className="text-[10px] text-muted-foreground mt-1 text-right pr-1">Press Enter to send</p>
      </div>
    </div>
  );
}
