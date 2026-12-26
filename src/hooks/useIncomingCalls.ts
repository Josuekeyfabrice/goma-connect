import { useEffect, useRef, useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Call as CallType, Profile } from '@/types/database';

interface IncomingCall extends CallType {
  caller?: Profile;
}

interface UseIncomingCallsReturn {
  incomingCall: IncomingCall | null;
  isLoading: boolean;
  error: Error | null;
  acceptCall: () => Promise<void>;
  rejectCall: () => Promise<void>;
  clearIncomingCall: () => void;
}

export const useIncomingCalls = (userId: string | null): UseIncomingCallsReturn => {
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const isMountedRef = useRef(true);
  const incomingIdRef = useRef<string | null>(null);

  // Subscribe to incoming calls
  useEffect(() => {
    if (!userId) return;
    isMountedRef.current = true;

    const handleNewCall = async (call: CallType) => {
      if (!isMountedRef.current) return;
      if (!call || call.status !== 'pending') return;
      if (incomingIdRef.current === call.id) return; // Already shown (broadcast + database event)

      incomingIdRef.current = call.id;
      setIncomingCall({ ...call });

      try {
        const { data: callerProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('user_id', call.caller_id)
          .single();

        if (!isMountedRef.current) return;
        if (callerProfile) {
          setIncomingCall((prev) => (prev && prev.id === call.id ? { ...call, caller: callerProfile } : prev));
        }
      } catch (err) {
        console.error('Error fetching caller profile:', err);
      }
    };

    const channel = supabase
      .channel(`incoming-calls-${userId}`)
      .on(
        'broadcast',
        { event: 'new-call' },
        ({ payload }) => {
          if (payload && payload.receiver_id === userId) {
            handleNewCall(payload as CallType);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'calls',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          const newCall = payload.new as CallType;
          if (newCall.status === 'pending') {
            handleNewCall(newCall);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'calls',
          filter: `receiver_id=eq.${userId}`,
        },
        (payload) => {
          if (!isMountedRef.current) return;
          const updatedCall = payload.new as CallType;
          if (updatedCall.status !== 'pending') {
            incomingIdRef.current = null;
            setIncomingCall((prev) => (prev && prev.id === updatedCall.id ? null : prev));
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      isMountedRef.current = false;
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [userId]);

  const acceptCall = useCallback(async () => {
    if (!incomingCall) {
      throw new Error('No incoming call to accept');
    }

    try {
      setIsLoading(true);
      setError(null);

      const { error: updateError } = await supabase
        .from('calls')
        .update({
          status: 'accepted',
          started_at: new Date().toISOString(),
        })
        .eq('id', incomingCall.id);

      if (updateError) throw updateError;

      incomingIdRef.current = null;
      if (isMountedRef.current) {
        setIncomingCall(null);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to accept call';
      if (isMountedRef.current) {
        setError(new Error(errorMsg));
      }
      throw err;
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [incomingCall]);

  const rejectCall = useCallback(async () => {
    if (!incomingCall) {
      throw new Error('No incoming call to reject');
    }

    try {
      setIsLoading(true);
      setError(null);

      const { error: updateError } = await supabase
        .from('calls')
        .update({ status: 'rejected', ended_at: new Date().toISOString() })
        .eq('id', incomingCall.id);

      if (updateError) throw updateError;

      incomingIdRef.current = null;
      if (isMountedRef.current) {
        setIncomingCall(null);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to reject call';
      if (isMountedRef.current) {
        setError(new Error(errorMsg));
      }
      throw err;
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [incomingCall]);

  const clearIncomingCall = useCallback(() => {
    incomingIdRef.current = null;
    setIncomingCall(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return {
    incomingCall,
    isLoading,
    error,
    acceptCall,
    rejectCall,
    clearIncomingCall,
  };
};
