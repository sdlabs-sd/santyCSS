<?php get_header(); ?>
<main class="shell padding-y-48">
	<div class="display-grid grid-columns-1 md:grid-columns-3 gap-24">
		<?php while ( have_posts() ) : the_post(); ?>
			<article id="post-<?php the_ID(); ?>" class="card padding-24 on-hover:shadow-lg transition-normal">
				<h2 class="text-size-18 text-semibold"><a class="color-text text-no-decoration" href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
				<div class="text-size-14 color-text-muted margin-top-8"><?php the_excerpt(); ?></div>
			</article>
		<?php endwhile; ?>
	</div>
	<nav class="margin-top-37"><?php the_posts_pagination(); ?></nav>
</main>
<?php get_footer(); ?>
