"""Generator gambar Word Cloud (PNG) berbasis Matplotlib headless untuk Stunting Insight."""
from __future__ import annotations

import io

import matplotlib
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from wordcloud import WordCloud


def generate_wordcloud_image(texts: pd.Series, label: str) -> bytes:
    """Menghasilkan gambar PNG word cloud untuk kelas tertentu."""
    joined = " ".join(texts.dropna().astype(str).tolist())
    if not joined.strip():
        joined = "tidak ada data"

    cmap_map = {
        "sehat": "Greens",
        "beresiko stunting": "YlOrBr",
        "stunting": "Reds",
    }
    wc = WordCloud(
        width=900,
        height=440,
        background_color="white",
        colormap=cmap_map.get(label, "Greens"),
        max_words=100,
        random_state=42,
        collocations=True,
    ).generate(joined)

    fig, ax = plt.subplots(figsize=(9, 4.4))
    ax.imshow(wc, interpolation="bilinear")
    ax.axis("off")
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    return buf.getvalue()
