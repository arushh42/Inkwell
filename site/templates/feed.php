<?php
/**
 * What a person sees when they open /de/feed.xml or /en/feed.xml in a
 * browser. Feed readers get the XML instead (see the feed.xml route).
 *
 * @var Kirby\Cms\Page $page
 */
$feedUrl = lurl('feed.xml');
?>
<?php snippet('header', ['description' => t('feed.intro')]) ?>

<div class="container section feed-page">
  <header class="page-head">
    <p class="kicker"><?= t('feed.kicker') ?></p>
    <h1 class="page-head__title"><?= kti(t('feed.title')) ?></h1>
    <p class="page-head__sub"><?= t('feed.intro') ?></p>
  </header>

  <div class="feed-page__layout">
    <section class="feed-copy" aria-labelledby="feed-copy-label">
      <h2 class="field__label" id="feed-copy-label"><?= t('feed.address') ?></h2>
      <code class="feed-copy__url" data-feed-url><?= esc($feedUrl) ?></code>
      <button class="btn btn--accent btn--block feed-copy__btn" type="button" data-feed-copy data-done="<?= esc(t('feed.copied'), 'attr') ?>"><?= t('feed.copy') ?></button>
      <p class="field__help"><?= t('feed.help') ?></p>
      <p class="feed-copy__apps"><?= kti(t('feed.apps')) ?></p>
    </section>

    <section class="feed-latest" aria-labelledby="feed-latest-title">
      <header class="section-head">
        <h2 class="section-head__title" id="feed-latest-title"><?= t('feed.latest') ?></h2>
        <span class="section-head__rule" aria-hidden="true"></span>
      </header>
      <ol class="feed-list">
        <?php foreach (inkwell_feed_items() as $item): ?>
          <?php $isPaper = $item->intendedTemplate()->name() === 'paper' ?>
          <li class="feed-list__item">
            <span class="feed-list__meta">
              <?= $isPaper ? t('feed.paper') : ($item->kind()->value() === 'blog' ? t('kind.blog.short') : t('kind.article')) ?>
              · <?= inkwell_date($item->date(), 'j M Y') ?>
            </span>
            <a class="feed-list__title" href="<?= $item->url() ?>"><?= $item->title()->esc() ?></a>
          </li>
        <?php endforeach ?>
      </ol>
    </section>
  </div>
</div>

<script>
  document.querySelector('[data-feed-copy]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const url = document.querySelector('[data-feed-url]');
    let copied = false;
    try {
      await navigator.clipboard.writeText(url.textContent.trim());
      copied = true;
    } catch {
      // clipboard API blocked: select the address and use the older copy command
      getSelection().selectAllChildren(url);
      copied = document.execCommand('copy');
    }
    if (!copied) return; // the address stays selected for Cmd/Ctrl+C
    const label = btn.textContent;
    btn.textContent = btn.dataset.done;
    setTimeout(() => { btn.textContent = label; }, 2000);
  });
</script>

<?php snippet('footer') ?>
