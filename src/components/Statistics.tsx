import { useEffect, useState } from 'react';

import { fetchFromMMCApi } from '@/lib/api';

const REPO = 'mrshappy0/mini-mealie';
const STORE_URL =
    'https://chromewebstore.google.com/detail/mini-mealie/lchfnbjpjoeejalacnpjnafenacmdocc';
const COUNT_UP_MS = 1500;

/** undefined while loading, null when the live number is unavailable. */
type LiveNumber = number | null | undefined;

const toPositiveNumber = (value: unknown): number | null => {
    const number = Number(value);
    return number > 0 ? number : null;
};

const fetchGitHub = async (path: string) => {
    const response = await fetch(`https://api.github.com/${path}`);
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    return response.json();
};

const fetchStoreStats = async () => {
    const data = await fetchFromMMCApi<{ numberOfUsers?: string; storeRating?: number | null }>(
        '/stats',
    );
    return {
        users: toPositiveNumber(data.numberOfUsers),
        rating: toPositiveNumber(data.storeRating),
    };
};

const fetchStargazers = async () =>
    toPositiveNumber((await fetchGitHub(`repos/${REPO}`)).stargazers_count);

// `type:issue` leaves out pull requests, which GitHub's `open_issues_count` includes.
const fetchIssuesResolved = async () => {
    const query = encodeURIComponent(`repo:${REPO} type:issue state:closed reason:completed`);
    return toPositiveNumber((await fetchGitHub(`search/issues?q=${query}&per_page=1`)).total_count);
};

const useCountUp = (target: LiveNumber) => {
    const [value, setValue] = useState(0);

    useEffect(() => {
        if (!target) return;

        let frame = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const progress = Math.min(Math.max(now - start, 0) / COUNT_UP_MS, 1);
            setValue(Math.round(target * (1 - (1 - progress) ** 3)));
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [target]);

    return value;
};

const compactNumber = new Intl.NumberFormat('en', { notation: 'compact' });

export const Statistics = () => {
    const [users, setUsers] = useState<LiveNumber>();
    const [rating, setRating] = useState<LiveNumber>();
    const [issuesResolved, setIssuesResolved] = useState<LiveNumber>();
    const [stargazers, setStargazers] = useState<LiveNumber>();

    useEffect(() => {
        fetchStoreStats()
            .catch(() => ({ users: null, rating: null }))
            .then((stats) => {
                setUsers(stats.users);
                setRating(stats.rating);
            });
        fetchIssuesResolved()
            .catch(() => null)
            .then(setIssuesResolved);
        fetchStargazers()
            .catch(() => null)
            .then(setStargazers);
    }, []);

    const animatedUsers = useCountUp(users);
    const animatedIssues = useCountUp(issuesResolved);
    const animatedStars = useCountUp(stargazers);

    const stats = [
        {
            url: STORE_URL,
            live: users,
            quantity: `${compactNumber.format(animatedUsers)}+`,
            description: 'Users',
        },
        {
            url: `${STORE_URL}/reviews`,
            live: rating,
            quantity: `${rating?.toFixed(1)} ★`,
            description: 'Store Rating',
        },
        {
            url: `https://github.com/${REPO}/issues?q=${encodeURIComponent('is:issue is:closed reason:completed')}`,
            live: issuesResolved,
            quantity: `${animatedIssues}`,
            description: 'Issues Resolved',
        },
        {
            url: `https://github.com/${REPO}/stargazers`,
            live: stargazers,
            quantity: `${animatedStars}`,
            description: 'Stargazers',
        },
    ].filter(({ live }) => live !== null);

    return (
        <section id="statistics">
            <div className="flex flex-wrap justify-around gap-6 text-center text-white">
                {stats.map(({ live, quantity, description, url }) => (
                    <a
                        key={description}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center space-y-1 min-w-[7.5rem]"
                    >
                        <h2 className="text-3xl sm:text-4xl font-bold">
                            {live === undefined ? '–' : quantity}
                        </h2>
                        <p className="text-xl text-muted-foreground">{description}</p>
                    </a>
                ))}
            </div>
        </section>
    );
};
