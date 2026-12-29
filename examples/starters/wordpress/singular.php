<?php get_header(); ?>
<main class="shell padding-y-48">
	<?php while ( have_posts() ) : the_post(); ?>
		<article id="post-<?php the_ID(); ?>">
			<h1 class="text-size-32 text-bold color-text"><?php the_title(); ?></h1>
			<div class="text-size-16 color-text margin-top-24"><?php the_content(); ?></div>
		</article>
	<?php endwhile; ?>
</main>
<?php get_footer(); ?>
