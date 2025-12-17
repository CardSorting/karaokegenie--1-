import { useEffect, useRef, useState } from 'react';

interface UseIntersectionObserverProps {
    threshold?: number | number[];
    root?: Element | Document | null;
    rootMargin?: string;
}

export const useIntersectionObserver = ({
    threshold = 0.6,
    root = null,
    rootMargin = '0px',
}: UseIntersectionObserverProps = {}) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const observerRef = useRef<IntersectionObserver | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleIntersect = (entries: IntersectionObserverEntry[]) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const index = Number(entry.target.getAttribute('data-index'));
                    if (!isNaN(index)) {
                        setActiveIndex(index);
                    }
                }
            });
        };

        observerRef.current = new IntersectionObserver(handleIntersect, {
            root,
            rootMargin,
            threshold,
        });

        // Observe all direct children
        Array.from(container.children).forEach((child) => {
            observerRef.current?.observe(child);
        });

        return () => {
            observerRef.current?.disconnect();
        };
    }, [root, rootMargin, threshold]); // Note: dependency on children changing isn't handled here automatically unless parent re-renders and key changes or similar. 
    // In Feed, 'videos' change triggers re-run usually. 
    // Optimization: Expose a method to re-observe if children change dynamically.

    return { containerRef, activeIndex, setActiveIndex };
};
