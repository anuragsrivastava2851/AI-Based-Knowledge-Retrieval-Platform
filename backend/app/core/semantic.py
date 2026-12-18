import numpy as np


def normalize(vectors) -> np.ndarray:
    a = np.asarray(vectors, dtype=np.float32)
    if a.ndim == 1:
        a = a[None, :]
    return a / np.clip(np.linalg.norm(a, axis=1, keepdims=True), 1e-9, None)


def cluster(vectors, threshold: float) -> list[list[int]]:
    """Greedy centroid clustering by cosine similarity. Returns lists of member indices."""
    X = normalize(vectors)
    centroids: list[np.ndarray] = []
    members: list[list[int]] = []
    for i, v in enumerate(X):
        if centroids:
            sims = np.stack(centroids) @ v
            j = int(sims.argmax())
            if sims[j] >= threshold:
                members[j].append(i)
                c = X[members[j]].mean(axis=0)
                centroids[j] = c / np.linalg.norm(c)
                continue
        centroids.append(v)
        members.append([i])
    return members