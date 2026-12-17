import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { useAuth } from "@/context/userContext";
import { useUI } from "@/context/UIContext";
import { api } from "@/lib/api";
import { formatReviewDate } from "@/lib/format";
import type { Review } from "@/types/bus";
import { Avatar } from "./Avatar";

export function Reviews({ routeId, onSummary }: { routeId: string; onSummary?: (avg: number, count: number) => void }) {
  const { user } = useAuth();
  const { setAuthOpen, toast } = useUI();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReviews(null);
    setFailed(false);
    api<Review[]>(`/api/reviews/${encodeURIComponent(routeId)}`)
      .then((list) => !cancelled && setReviews(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [routeId]);

  const count = reviews?.length ?? 0;
  const average = count ? reviews!.reduce((sum, r) => sum + r.rating, 0) / count : 0;
  useEffect(() => {
    if (reviews) onSummary?.(average, count);
  }, [reviews, average, count, onSummary]);

  const submit = async () => {
    if (!user) return setAuthOpen(true);
    setSending(true);
    try {
      const saved = await api<Review>(`/api/reviews/${encodeURIComponent(routeId)}`, { method: "POST", authed: true, body: { rating, comment } });
      setReviews((list) => [saved, ...(list ?? [])]);
      setRating(0);
      setComment("");
      setWriting(false);
      toast("Thanks, your review is posted.", "success");
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>

      {reviews === null && !failed && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-ink-400" /></div>}
      {failed && <p className="py-4 text-sm text-ink-500">Couldn&apos;t load reviews right now.</p>}
      {reviews && count === 0 && <p className="text-sm text-ink-500">No reviews yet. Be the first to rate this route.</p>}

      {reviews && count > 0 && (
        <ul className="space-y-3">
          {reviews.map((review, i) => (
            <li key={i} className="rounded-lg bg-ink-50 p-4">
              <div className="flex items-center gap-3">
                <Avatar name={review.userName} src={review.userImage} size={44} />
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-bold text-ink-900">{review.userName}</div>
                  <div className="flex items-center gap-1.5 text-sm text-ink-500">
                    <span className="flex" aria-label={`${review.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((v) => <Star key={v} className={`h-3 w-3 ${v <= review.rating ? "fill-amber-400 text-amber-400" : "text-ink-300"}`} />)}
                    </span>
                    · {formatReviewDate(review.time)}
                  </div>
                </div>
              </div>
              {review.comment && <p className="mt-2 text-[15px] leading-relaxed text-ink-800">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      {!writing ? (
        <button onClick={() => (user ? setWriting(true) : setAuthOpen(true))} className="btn btn-ghost mt-6 w-full">
          Write a review
        </button>
      ) : (
        <div className="mt-6 rounded-lg border-2 border-ink-200 p-4">
          <div className="text-[15px] font-bold text-ink-900">Rate route {routeId}</div>
          <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button key={value} onClick={() => setRating(value)} onMouseEnter={() => setHover(value)} aria-label={`${value} star${value > 1 ? "s" : ""}`} aria-pressed={rating === value} className="rounded p-0.5">
                <Star className={`h-7 w-7 transition-colors ${value <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-ink-300"}`} />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="How was your trip? Crowding, timing, driving…"
            className="field mt-3 h-auto resize-none py-2.5"
          />
          <div className="mt-3 flex gap-2">
            <button onClick={() => setWriting(false)} className="btn btn-ghost flex-1">Cancel</button>
            <button onClick={submit} disabled={sending || !rating || !comment.trim()} className="btn btn-dark flex-1">
              {sending ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : "Post review"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
