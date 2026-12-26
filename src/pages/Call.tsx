import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Loader2, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { WebRTCSignaling, getRTCConfiguration, type SignalingMessage } from '@/utils/webrtc-signaling';
import { useConnectionQuality } from '@/hooks/useConnectionQuality';
import { SignalStrengthIndicator } from '@/components/calls/SignalStrengthIndicator';
import type { Profile, Call as CallType } from '@/types/database';

const MAX_RECONNECTION_ATTEMPTS = 3;
const RECONNECTION_DELAY = 2000;
const CALL_TIMEOUT_MS = 45000;
const OFFER_RESEND_MS = 2500;

const Call = () => {
  const { userId } = useParams<{ userId: string }>();
  const [searchParams] = useSearchParams();
  const callType = (searchParams.get('type') === 'video' ? 'video' : 'voice') as 'voice' | 'video';
  const incomingCallId = searchParams.get('callId');

  const { user } = useAuth();
  const myId = user?.id ?? null;
  const navigate = useNavigate();
  const { toast } = useToast();

  const [partner, setPartner] = useState<Profile | null>(null);
  const [callStatus, setCallStatus] = useState<'connecting' | 'ringing' | 'connected' | 'ended' | 'reconnecting'>('connecting');
  const [call, setCall] = useState<CallType | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(callType === 'video');
  const [callDuration, setCallDuration] = useState(0);
  const [connectionState, setConnectionState] = useState<string>('new');
  const [isWebRTCReady, setIsWebRTCReady] = useState(false);
  const [reconnectionAttempts, setReconnectionAttempts] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const signalingRef = useRef<WebRTCSignaling | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const callIdRef = useRef<string | null>(null);
  const isInitiatorRef = useRef(!incomingCallId);
  const answerSentRef = useRef(false);
  const answeredRef = useRef(false);
  const acceptedRef = useRef(false);
  const endedRef = useRef(false);
  const reconnectingRef = useRef(false);
  const reconnectionAttemptsRef = useRef(0);
  const offerRetryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initWebRTCRef = useRef<((isInitiator: boolean, callId: string) => Promise<void>) | null>(null);

  // Connection quality monitoring
  const connectionQuality = useConnectionQuality({
    peerConnection: peerConnectionRef.current,
    enabled: callStatus === 'connected',
  });

  const stopOfferRetries = useCallback(() => {
    if (offerRetryTimerRef.current) {
      clearInterval(offerRetryTimerRef.current);
      offerRetryTimerRef.current = null;
    }
  }, []);

  const clearRingTimeout = useCallback(() => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    stopOfferRetries();
    clearRingTimeout();
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;

    if (peerConnectionRef.current) {
      try {
        peerConnectionRef.current.close();
      } catch (e) {
        console.log('Error closing peer connection:', e);
      }
      peerConnectionRef.current = null;
    }

    signalingRef.current?.disconnect();
    signalingRef.current = null;

    pendingCandidatesRef.current = [];
    pendingOfferRef.current = null;
    answerSentRef.current = false;
    answeredRef.current = false;
    reconnectingRef.current = false;
  }, [stopOfferRetries, clearRingTimeout]);

  const flushPendingCandidates = useCallback(async (pc: RTCPeerConnection) => {
    const list = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const candidate of list) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.error('Error adding pending ICE candidate:', e);
      }
    }
  }, []);

  const resendOfferIfPossible = useCallback(async () => {
    const pc = peerConnectionRef.current;
    const sig = signalingRef.current;
    if (!pc || !sig || !isInitiatorRef.current || answeredRef.current) return;
    if (pc.localDescription && pc.localDescription.type === 'offer') {
      await sig.sendOffer(pc.localDescription);
    }
  }, []);

  // Handle incoming signaling messages
  const handleSignalingMessage = useCallback(async (message: SignalingMessage) => {
    if (endedRef.current) return;
    const pc = peerConnectionRef.current;

    if (message.type === 'call-ended') {
      endedRef.current = true;
      setCallStatus('ended');
      cleanup();
      toast({ title: 'Appel terminé', description: "L'autre personne a raccroché." });
      setTimeout(() => navigate('/messages'), 1200);
      return;
    }

    // The other side is ready to receive the offer: send it again
    if (message.type === 'ready') {
      await resendOfferIfPossible();
      return;
    }

    if (message.type === 'ice-candidate') {
      const candidate = message.payload as RTCIceCandidateInit;
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.error('Error adding ICE candidate:', e);
        }
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
      return;
    }

    if (!pc) {
      // Keep the offer if it arrives before the call is set up
      if (message.type === 'offer') {
        pendingOfferRef.current = message.payload as RTCSessionDescriptionInit;
      }
      return;
    }

    try {
      if (message.type === 'offer') {
        if (isInitiatorRef.current) return; // The caller does not handle offers
        const offer = message.payload as RTCSessionDescriptionInit;

        // The caller sends the offer again until it gets the answer.
        // If we already answered, send the answer again.
        if (answerSentRef.current && pc.localDescription) {
          await signalingRef.current?.sendAnswer(pc.localDescription);
          return;
        }
        if (pc.signalingState !== 'stable') return;

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingCandidates(pc);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        answerSentRef.current = true;
        await signalingRef.current?.sendAnswer(pc.localDescription ?? answer);
      } else if (message.type === 'answer') {
        if (!isInitiatorRef.current || answeredRef.current) return;
        if (pc.signalingState !== 'have-local-offer') return;

        await pc.setRemoteDescription(new RTCSessionDescription(message.payload as RTCSessionDescriptionInit));
        answeredRef.current = true;
        stopOfferRetries();
        await flushPendingCandidates(pc);
      }
    } catch (error) {
      console.error('Error handling signaling message:', error);
    }
  }, [navigate, toast, cleanup, stopOfferRetries, flushPendingCandidates, resendOfferIfPossible]);

  // Reconnection logic
  const attemptReconnection = useCallback(async () => {
    if (reconnectingRef.current || reconnectionAttemptsRef.current >= MAX_RECONNECTION_ATTEMPTS) {
      return;
    }
    const callId = callIdRef.current;
    if (!callId || endedRef.current) return;

    reconnectingRef.current = true;
    reconnectionAttemptsRef.current += 1;
    setReconnectionAttempts(reconnectionAttemptsRef.current);
    setCallStatus('reconnecting');

    try {
      stopOfferRetries();
      if (peerConnectionRef.current) {
        try {
          peerConnectionRef.current.close();
        } catch (e) {
          console.log('Error closing peer connection:', e);
        }
        peerConnectionRef.current = null;
      }
      pendingCandidatesRef.current = [];
      pendingOfferRef.current = null;
      answerSentRef.current = false;
      answeredRef.current = false;

      await new Promise(resolve => setTimeout(resolve, RECONNECTION_DELAY));

      const init = initWebRTCRef.current;
      if (init) {
        await init(isInitiatorRef.current, callId);
      }
    } catch (error) {
      console.error('Reconnection failed:', error);
    }

    reconnectingRef.current = false;
  }, [stopOfferRetries]);

  // Initialize WebRTC
  const initWebRTC = useCallback(async (isInitiator: boolean, callId: string) => {
    if (!myId || !userId) return;
    if (peerConnectionRef.current) return;

    isInitiatorRef.current = isInitiator;
    callIdRef.current = callId;
    setCallStatus(isInitiator && !acceptedRef.current ? 'ringing' : 'connecting');

    try {
      // Signaling channel first
      if (signalingRef.current) {
        signalingRef.current.disconnect();
        signalingRef.current = null;
      }
      const sig = new WebRTCSignaling(callId, myId, userId, handleSignalingMessage);
      signalingRef.current = sig;

      const signalingConnected = await sig.connect();
      if (!signalingConnected) {
        throw new Error('Connexion au serveur d\'appels impossible. Vérifiez votre connexion internet.');
      }

      // Microphone and camera
      const constraints: MediaStreamConstraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: callType === 'video' ? {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          facingMode: 'user',
          frameRate: { ideal: 30, max: 30 },
        } : false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (e) {
        console.warn('Media access with ideal settings failed, trying fallback', e);
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: callType === 'video' });
        } catch (e2) {
          if (callType === 'video') {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
              setIsVideoEnabled(false);
              toast({
                title: 'Caméra indisponible',
                description: "L'appel continue en audio seulement.",
              });
            } catch (e3) {
              throw new Error("Impossible d'accéder au microphone. Autorisez le micro dans votre navigateur, puis réessayez.");
            }
          } else {
            throw new Error("Impossible d'accéder au microphone. Autorisez le micro dans votre navigateur, puis réessayez.");
          }
        }
      }
      localStreamRef.current = stream;

      if (localVideoRef.current && callType === 'video') {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
      }

      const pc = new RTCPeerConnection(getRTCConfiguration());
      peerConnectionRef.current = pc;
      remoteStreamRef.current = new MediaStream();

      stream.getTracks().forEach(track => {
        pc.addTrack(track, stream);
      });

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          remoteStreamRef.current = event.streams[0];
        } else {
          if (!remoteStreamRef.current) remoteStreamRef.current = new MediaStream();
          remoteStreamRef.current.addTrack(event.track);
        }

        if (remoteVideoRef.current && callType === 'video') {
          remoteVideoRef.current.srcObject = remoteStreamRef.current;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStreamRef.current;
          remoteAudioRef.current.play().catch(err => {
            console.log('Audio autoplay blocked, waiting for user interaction:', err);
          });
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          signalingRef.current?.sendIceCandidate(event.candidate);
        }
      };

      pc.onconnectionstatechange = () => {
        setConnectionState(pc.connectionState);

        if (pc.connectionState === 'connected') {
          setCallStatus('connected');
          setIsWebRTCReady(true);
          reconnectionAttemptsRef.current = 0;
          setReconnectionAttempts(0);
          if (remoteAudioRef.current && remoteAudioRef.current.srcObject) {
            remoteAudioRef.current.play().catch(() => {});
          }
        } else if (pc.connectionState === 'failed') {
          void attemptReconnection();
        } else if (pc.connectionState === 'disconnected') {
          setTimeout(() => {
            if (peerConnectionRef.current === pc && pc.connectionState === 'disconnected') {
              void attemptReconnection();
            }
          }, 3000);
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          setCallStatus('connected');
          setIsWebRTCReady(true);
        } else if (pc.iceConnectionState === 'failed') {
          void attemptReconnection();
        }
      };

      if (isInitiator) {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: callType === 'video',
        });
        await pc.setLocalDescription(offer);
        await sig.sendOffer(pc.localDescription ?? offer);

        // Send the offer again until the answer arrives (the other side may not be ready)
        stopOfferRetries();
        offerRetryTimerRef.current = setInterval(() => {
          void resendOfferIfPossible();
        }, OFFER_RESEND_MS);
      } else {
        // Tell the caller that we are ready to receive the offer
        await sig.sendReady();

        const queuedOffer = pendingOfferRef.current;
        if (queuedOffer) {
          pendingOfferRef.current = null;
          await handleSignalingMessage({
            type: 'offer',
            payload: queuedOffer,
            from: userId,
            to: myId,
            callId,
          });
        }
      }
    } catch (error) {
      console.error('WebRTC initialization error:', error);
      if (reconnectingRef.current) {
        setCallStatus('reconnecting');
      } else {
        setCallStatus('ended');
      }
      toast({
        title: 'Erreur de connexion',
        description: error instanceof Error ? error.message : "Impossible d'établir la connexion",
        variant: 'destructive',
      });
    }
  }, [myId, userId, callType, toast, handleSignalingMessage, attemptReconnection, stopOfferRetries, resendOfferIfPossible]);

  initWebRTCRef.current = initWebRTC;

  // Initialize call
  useEffect(() => {
    if (!myId || !userId) {
      navigate('/messages');
      return;
    }

    let cancelled = false;
    endedRef.current = false;
    acceptedRef.current = false;
    isInitiatorRef.current = !incomingCallId;
    reconnectionAttemptsRef.current = 0;

    const init = async () => {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (cancelled) return;
      if (!profileData) {
        toast({
          title: 'Utilisateur introuvable',
          description: "Impossible de trouver cette personne.",
          variant: 'destructive',
        });
        navigate('/messages');
        return;
      }
      setPartner(profileData as Profile);

      if (incomingCallId) {
        // Receiver side: the call was accepted in the incoming call dialog
        const { data: callData } = await supabase
          .from('calls')
          .select('*')
          .eq('id', incomingCallId)
          .single();

        if (cancelled) return;
        if (!callData) {
          toast({ title: 'Erreur', description: "Cet appel n'existe plus.", variant: 'destructive' });
          navigate('/messages');
          return;
        }

        const typedCall = callData as CallType;
        setCall(typedCall);
        callIdRef.current = typedCall.id;

        if (typedCall.status === 'accepted') {
          acceptedRef.current = true;
          setCallStatus('connecting');
          await initWebRTCRef.current?.(false, typedCall.id);
        } else if (typedCall.status === 'pending') {
          setCallStatus('ringing');
        } else {
          endedRef.current = true;
          setCallStatus('ended');
          setTimeout(() => navigate('/messages'), 1000);
        }
        return;
      }

      // Caller side: create the call
      const { data: callData, error } = await supabase
        .from('calls')
        .insert({
          caller_id: myId,
          receiver_id: userId,
          status: 'pending',
          call_type: callType,
        })
        .select()
        .single();

      if (cancelled) {
        if (callData?.id) {
          supabase.from('calls').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', callData.id);
        }
        return;
      }
      if (error || !callData) {
        toast({
          title: 'Erreur',
          description: "Impossible d'initier l'appel",
          variant: 'destructive',
        });
        navigate('/messages');
        return;
      }

      const typedCall = callData as CallType;
      setCall(typedCall);
      callIdRef.current = typedCall.id;
      setCallStatus('ringing');

      // Instant notification for the receiver
      const channel = supabase.channel(`incoming-calls-${userId}`);
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.send({
            type: 'broadcast',
            event: 'new-call',
            payload: typedCall,
          });
          supabase.removeChannel(channel);
        }
      });

      // No answer after 45 seconds
      ringTimeoutRef.current = setTimeout(async () => {
        if (acceptedRef.current || endedRef.current) return;
        endedRef.current = true;
        await supabase
          .from('calls')
          .update({ status: 'missed', ended_at: new Date().toISOString() })
          .eq('id', typedCall.id)
          .eq('status', 'pending');
        cleanup();
        setCallStatus('ended');
        toast({ title: 'Pas de réponse', description: "La personne n'a pas répondu." });
        setTimeout(() => navigate('/messages'), 1200);
      }, CALL_TIMEOUT_MS);

      await initWebRTCRef.current?.(true, typedCall.id);
    };

    init();

    return () => {
      cancelled = true;
      const callId = callIdRef.current;
      const shouldClose = !endedRef.current && !acceptedRef.current && isInitiatorRef.current && !!callId;
      cleanup();
      if (shouldClose && callId) {
        supabase
          .from('calls')
          .update({ status: 'ended', ended_at: new Date().toISOString() })
          .eq('id', callId)
          .eq('status', 'pending');
      }
    };
  }, [myId, userId, incomingCallId, callType, navigate, toast, cleanup]);

  // Subscribe to call status changes
  useEffect(() => {
    const callId = call?.id;
    if (!callId) return;

    const channel = supabase
      .channel(`call-status-${callId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'calls',
          filter: `id=eq.${callId}`,
        },
        (payload) => {
          const updatedCall = payload.new as CallType;
          setCall(updatedCall);

          if (updatedCall.status === 'accepted') {
            acceptedRef.current = true;
            clearRingTimeout();
            if (isInitiatorRef.current) {
              setCallStatus(prev => (prev === 'ringing' ? 'connecting' : prev));
            }
          } else if (updatedCall.status === 'rejected') {
            if (endedRef.current) return;
            endedRef.current = true;
            setCallStatus('ended');
            cleanup();
            toast({
              title: 'Appel refusé',
              description: "L'utilisateur a refusé l'appel",
            });
            setTimeout(() => navigate('/messages'), 1500);
          } else if (updatedCall.status === 'ended' || updatedCall.status === 'missed') {
            if (endedRef.current) return;
            endedRef.current = true;
            setCallStatus('ended');
            cleanup();
            if (updatedCall.status === 'missed') {
              toast({ title: 'Appel manqué', description: 'La personne n\'a pas répondu.' });
            }
            setTimeout(() => navigate('/messages'), 1200);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [call?.id, navigate, toast, cleanup, clearRingTimeout]);

  // Call duration timer
  useEffect(() => {
    if (callStatus !== 'connected' || !isWebRTCReady) return;

    const interval = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [callStatus, isWebRTCReady]);

  const acceptCall = async () => {
    const callId = callIdRef.current;
    if (!callId) return;

    acceptedRef.current = true;
    const { error } = await supabase
      .from('calls')
      .update({
        status: 'accepted',
        started_at: new Date().toISOString(),
      })
      .eq('id', callId);

    if (error) {
      acceptedRef.current = false;
      toast({ title: 'Erreur', description: "Impossible d'accepter l'appel", variant: 'destructive' });
      return;
    }

    setCallStatus('connecting');
    await initWebRTCRef.current?.(false, callId);
  };

  const rejectCall = async () => {
    const callId = callIdRef.current;
    endedRef.current = true;
    if (callId) {
      await supabase
        .from('calls')
        .update({ status: 'rejected', ended_at: new Date().toISOString() })
        .eq('id', callId);
    }
    cleanup();
    navigate('/messages');
  };

  const endCall = async () => {
    const callId = callIdRef.current;
    endedRef.current = true;
    if (callId) {
      await signalingRef.current?.sendCallEnded();
      await supabase
        .from('calls')
        .update({
          status: 'ended',
          ended_at: new Date().toISOString(),
        })
        .eq('id', callId);
    }
    cleanup();
    setCallStatus('ended');
    navigate('/messages');
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleUserInteraction = () => {
    if (remoteAudioRef.current && remoteAudioRef.current.srcObject) {
      remoteAudioRef.current.play().catch(() => {});
    }
  };

  const handleManualReconnect = () => {
    reconnectionAttemptsRef.current = 0;
    setReconnectionAttempts(0);
    void attemptReconnection();
  };

  if (!partner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col" onClick={handleUserInteraction}>
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        style={{ display: 'none' }}
      />

      {/* Video Area */}
      {callType === 'video' && callStatus === 'connected' && (
        <div className="flex-1 relative bg-black">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute bottom-4 right-4 w-32 h-24 rounded-lg object-cover border-2 border-background"
          />
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <div className="bg-black/50 text-white px-3 py-1 rounded-full text-sm">
              {formatDuration(callDuration)}
            </div>
            <SignalStrengthIndicator quality={connectionQuality} />
          </div>
        </div>
      )}

      {/* Voice Call / Connecting UI */}
      {(callType === 'voice' || callStatus !== 'connected') && (
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <Avatar className="h-32 w-32 mb-6">
            <AvatarImage src={partner.avatar_url || ''} />
            <AvatarFallback className="bg-primary text-primary-foreground text-4xl">
              {partner.full_name?.charAt(0)?.toUpperCase() || '?'}
            </AvatarFallback>
          </Avatar>
          <h2 className="font-display text-2xl font-bold mb-2">
            {partner.full_name || 'Utilisateur'}
          </h2>
          <p className="text-muted-foreground mb-4">
            {callStatus === 'connecting' && 'Connexion en cours...'}
            {callStatus === 'ringing' && (incomingCallId ? 'Appel entrant...' : 'Appel en cours...')}
            {callStatus === 'connected' && formatDuration(callDuration)}
            {callStatus === 'reconnecting' && `Reconnexion... (${reconnectionAttempts}/${MAX_RECONNECTION_ATTEMPTS})`}
            {callStatus === 'ended' && 'Appel terminé'}
          </p>

          {callStatus === 'connected' && (
            <div className="mb-4">
              <SignalStrengthIndicator quality={connectionQuality} />
            </div>
          )}

          {callStatus === 'ringing' && (
            <div className="flex items-center justify-center animate-pulse">
              <div className="h-4 w-4 rounded-full bg-primary mr-2" />
              <div className="h-4 w-4 rounded-full bg-primary mr-2" />
              <div className="h-4 w-4 rounded-full bg-primary" />
            </div>
          )}

          {callStatus === 'connecting' && (
            <div className="flex flex-col items-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
              <p className="text-xs text-muted-foreground">
                État: {connectionState}
              </p>
            </div>
          )}

          {callStatus === 'reconnecting' && (
            <div className="flex flex-col items-center gap-2">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">
                Tentative de reconnexion...
              </p>
              {reconnectionAttempts >= MAX_RECONNECTION_ATTEMPTS && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManualReconnect}
                >
                  Réessayer manuellement
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="p-8 flex items-center justify-center gap-6 bg-muted/50">
        {callStatus === 'ringing' && incomingCallId && (
          <>
            <Button
              variant="destructive"
              size="lg"
              className="h-16 w-16 rounded-full"
              onClick={rejectCall}
            >
              <PhoneOff className="h-6 w-6" />
            </Button>
            <Button
              size="lg"
              className="h-16 w-16 rounded-full bg-green-500 hover:bg-green-600"
              onClick={acceptCall}
            >
              <Phone className="h-6 w-6" />
            </Button>
          </>
        )}

        {(callStatus === 'connected' || callStatus === 'connecting' || callStatus === 'reconnecting' || (callStatus === 'ringing' && !incomingCallId)) && (
          <>
            <Button
              variant={isMuted ? 'destructive' : 'secondary'}
              size="lg"
              className="h-14 w-14 rounded-full"
              onClick={toggleMute}
            >
              {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </Button>

            {callType === 'video' && (
              <Button
                variant={isVideoEnabled ? 'secondary' : 'destructive'}
                size="lg"
                className="h-14 w-14 rounded-full"
                onClick={toggleVideo}
              >
                {isVideoEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
              </Button>
            )}

            <Button
              variant="destructive"
              size="lg"
              className="h-16 w-16 rounded-full"
              onClick={endCall}
            >
              <PhoneOff className="h-6 w-6" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default Call;
